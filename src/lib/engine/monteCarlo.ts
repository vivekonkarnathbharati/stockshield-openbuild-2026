import {
  DEFAULT_SIM_ITERATIONS,
  HORIZON_DAYS,
  MAX_SIM_ITERATIONS,
} from "@/lib/constants";
import { roundTo } from "@/lib/format";
import type { DailyBand, SkuItem } from "@/lib/types";

export { DEFAULT_SIM_ITERATIONS, HORIZON_DAYS, MAX_SIM_ITERATIONS };

/** Deterministic seeded PRNG (Mulberry32). */
function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashSkuSeed(skuId: string, baseSeed: number): number {
  let hash = baseSeed >>> 0;
  for (let i = 0; i < skuId.length; i++) {
    hash = Math.imul(hash ^ skuId.charCodeAt(i), 16777619) >>> 0;
  }
  return hash;
}

/** Pre-generates Common Random Numbers demand paths using paired Box-Muller normals. */
export function generateDemandMatrix(
  mean: number,
  std: number,
  iterations: number,
  seed: number
): Float64Array {
  const rng = createMulberry32(seed);
  const len = iterations * HORIZON_DAYS;
  const matrix = new Float64Array(len);
  const twoPi = 2 * Math.PI;

  for (let i = 0; i < len; i += 2) {
    const u1 = Math.max(1e-9, rng());
    const u2 = rng();
    const mag = Math.sqrt(-2 * Math.log(u1));
    const angle = twoPi * u2;
    matrix[i] = Math.max(0, mean + std * (mag * Math.cos(angle)));
    if (i + 1 < len) {
      matrix[i + 1] = Math.max(0, mean + std * (mag * Math.sin(angle)));
    }
  }
  return matrix;
}

function percentile(sorted: Float64Array, p: number): number {
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.floor((sorted.length - 1) * p))
  );
  return Math.round(sorted[idx]);
}

export interface MonteCarloInput {
  sku: SkuItem;
  demandMatrix: Float64Array;
  iterations: number;
  effectiveLeadTimeDays: number;
  inTransitEtaDays?: number;
  extraOrderQty: number;
  skipBands?: boolean;
}

export interface MonteCarloOutput {
  stockoutProb: number;
  expectedStockoutDays: number;
  expectedLossInr: number;
  bands: DailyBand[];
}

/**
 * Simulates 30-day stock trajectories using shared CRN demand paths.
 * Higher starting stock or extraOrderQty monotonically reduces or holds stockout risk.
 */
export function runMonteCarloWithMatrix(input: MonteCarloInput): MonteCarloOutput {
  const { sku, demandMatrix, iterations, effectiveLeadTimeDays, extraOrderQty, skipBands } = input;
  const onOrderEta = input.inTransitEtaDays ?? sku.onOrderEtaDays;
  const dailySnapshots: Float64Array[] | null = skipBands
    ? null
    : Array.from({ length: HORIZON_DAYS }, () => new Float64Array(iterations));
  let stockoutRuns = 0;
  let totalStockoutDays = 0;

  for (let run = 0; run < iterations; run++) {
    let stock = sku.currentStock;
    let hadStockout = false;
    const offset = run * HORIZON_DAYS;

    for (let day = 0; day < HORIZON_DAYS; day++) {
      const dayNumber = day + 1;
      if (sku.onOrderQty > 0 && onOrderEta <= HORIZON_DAYS && dayNumber === onOrderEta) {
        stock += sku.onOrderQty;
      }
      if (extraOrderQty > 0 && effectiveLeadTimeDays <= HORIZON_DAYS && dayNumber === effectiveLeadTimeDays) {
        stock += extraOrderQty;
      }
      stock -= demandMatrix[offset + day];
      if (stock < 0) {
        hadStockout = true;
        totalStockoutDays += 1;
        stock = 0;
      }
      if (dailySnapshots) dailySnapshots[day][run] = stock;
    }

    if (hadStockout) stockoutRuns += 1;
  }

  const bands: DailyBand[] = dailySnapshots
    ? dailySnapshots.map((arr, idx) => {
        arr.sort();
        return { day: idx + 1, p10: percentile(arr, 0.1), p50: percentile(arr, 0.5), p90: percentile(arr, 0.9) };
      })
    : [];

  const stockoutProb = roundTo(stockoutRuns / iterations, 4);
  const expectedStockoutDays = roundTo(totalStockoutDays / iterations, 1);
  const expectedLossInr = Math.round((totalStockoutDays / iterations) * sku.lineStopCostPerDayInr);

  return { stockoutProb, expectedStockoutDays, expectedLossInr, bands };
}
