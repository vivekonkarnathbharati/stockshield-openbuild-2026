import {
  MAX_DELAY_DAYS,
  MAX_DEMAND_MULT,
  MIN_DELAY_DAYS,
  MIN_DEMAND_MULT,
} from "@/lib/constants";
import { roundTo } from "@/lib/format";
import type { InventoryMetrics, ServiceLevel, SkuItem, SupplyShock } from "@/lib/types";

const Z_SCORES: Record<ServiceLevel, number> = {
  90: 1.282,
  95: 1.645,
  99: 2.326,
};

/** Economic Order Quantity: sqrt((2 * D * S) / H). */
export function calculateEoq(
  annualDemand: number,
  orderCostInr: number,
  annualHoldingCostPerUnit: number
): number {
  if (annualDemand <= 0 || orderCostInr <= 0 || annualHoldingCostPerUnit <= 0) {
    return 0;
  }
  return Math.sqrt((2 * annualDemand * orderCostInr) / annualHoldingCostPerUnit);
}

/** Safety Stock: Z * sigma_d * sqrt(L). */
export function calculateSafetyStock(
  zScore: number,
  dailyDemandStd: number,
  leadTimeDays: number
): number {
  if (zScore <= 0 || dailyDemandStd <= 0 || leadTimeDays <= 0) {
    return 0;
  }
  return zScore * dailyDemandStd * Math.sqrt(leadTimeDays);
}

/** Reorder Point: (mu_d * L) + SS. */
export function calculateReorderPoint(
  dailyDemandMean: number,
  leadTimeDays: number,
  safetyStock: number
): number {
  return Math.max(0, dailyDemandMean * leadTimeDays + safetyStock);
}

function shockMatchesSku(sku: SkuItem, shock: SupplyShock): boolean {
  if (shock.targetType === "sku") return shock.targetId === sku.id;
  if (shock.targetType === "supplier") return shock.targetId === sku.supplierId;
  if (shock.targetType === "category") return shock.targetId === sku.category;
  return sku.customerIds.includes(shock.targetId as SkuItem["customerIds"][number]);
}

/** Applies validated supply and demand shocks to a single SKU. */
export function applyShocksToSku(
  sku: SkuItem,
  shocks: readonly SupplyShock[]
): { effectiveLeadTimeDays: number; addedDelayDays: number; effectiveDailyDemand: number; effectiveDemandStd: number } {
  let addedDelay = 0;
  let demandMult = 1;

  for (const shock of shocks) {
    if (!shockMatchesSku(sku, shock)) continue;
    addedDelay += shock.delayDays;
    demandMult *= shock.demandMultiplier;
  }

  const clampedDelay = Math.min(MAX_DELAY_DAYS, Math.max(MIN_DELAY_DAYS, addedDelay));
  const clampedMult = Math.min(MAX_DEMAND_MULT, Math.max(MIN_DEMAND_MULT, demandMult));

  return {
    effectiveLeadTimeDays: sku.baseLeadTimeDays + clampedDelay,
    addedDelayDays: clampedDelay,
    effectiveDailyDemand: sku.dailyDemandMean * clampedMult,
    effectiveDemandStd: sku.dailyDemandStd * clampedMult,
  };
}

/** Computes EOQ, Safety Stock, ROP, and Days of Cover under active shocks. */
export function computeInventoryMetrics(
  sku: SkuItem,
  shocks: readonly SupplyShock[],
  serviceLevel: ServiceLevel
): InventoryMetrics {
  const { effectiveLeadTimeDays, effectiveDailyDemand, effectiveDemandStd } =
    applyShocksToSku(sku, shocks);
  const annualDemand = effectiveDailyDemand * 365;
  const holdingCostPerUnit = sku.unitCostInr * sku.holdingCostPct;

  const eoq = Math.round(
    calculateEoq(annualDemand, sku.orderCostInr, holdingCostPerUnit)
  );
  const safetyStock = Math.round(
    calculateSafetyStock(
      Z_SCORES[serviceLevel],
      effectiveDemandStd,
      effectiveLeadTimeDays
    )
  );
  const reorderPoint = Math.round(
    calculateReorderPoint(effectiveDailyDemand, effectiveLeadTimeDays, safetyStock)
  );
  const daysOfCover =
    effectiveDailyDemand > 0
      ? roundTo(sku.currentStock / effectiveDailyDemand, 1)
      : 999;

  return {
    eoq,
    safetyStock,
    reorderPoint,
    daysOfCover,
    effectiveLeadTimeDays,
    effectiveDailyDemand: roundTo(effectiveDailyDemand, 1),
  };
}
