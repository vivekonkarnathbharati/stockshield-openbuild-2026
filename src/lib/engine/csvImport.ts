import { MAX_BODY_BYTES, SKU_CATEGORIES, SUPPLIER_IDS } from "@/lib/constants";
import type { CustomerId, SkuCategory, SkuItem, SupplierId } from "@/lib/types";

const VALID_CATEGORIES = new Set<string>(SKU_CATEGORIES);
const VALID_SUPPLIERS = new Set<string>(SUPPLIER_IDS);

const MAX_CUSTOM_SKUS = 40;
const MAX_CSV_BYTES = MAX_BODY_BYTES;

export const SAMPLE_SKU_CSV = [
  "id,name,category,supplierId,unitCostInr,lineStopCostPerDayInr,dailyDemandMean,dailyDemandStd,baseLeadTimeDays,currentStock",
  'SKU-101,"Caliper Pin, M10",Fasteners,SUP-CHAKAN,42,950000,450,50,4,3200',
  "SKU-102,Hub Bearing 6205,Bearings,SUP-PCMC,820,700000,35,6,5,320",
  "SKU-103,Manifold Gasket,Gaskets,SUP-TALEGAON,68,520000,190,25,3,1800",
  "SKU-104,ABS Wheel Sensor,Sensors,SUP-IMPORT,1400,880000,20,5,8,210",
].join("\n");

export interface CsvImportSummary {
  rowsDetected: number;
  validCount: number;
  rejectedReasons: string[];
  suppliersCount: number;
}

/** Splits a single CSV line respecting RFC-4180 double-quoted fields. */
function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cur = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cells.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

function parseStrictPositive(raw: string, min: number, max: number): number | null {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return n;
}

function parseRowToSku(
  cols: string[],
  rowNum: number,
  seen: Set<string>
): { sku?: SkuItem; error?: string } {
  if (cols.length < 10) return { error: `Row ${rowNum}: expected 10 columns, got ${cols.length}.` };
  const id = cols[0];
  const name = cols[1];
  if (!id || !name) return { error: `Row ${rowNum}: missing SKU id or name.` };
  if (seen.has(id)) return { error: `Row ${rowNum}: duplicate SKU id "${id}".` };
  if (!VALID_CATEGORIES.has(cols[2] as SkuCategory)) {
    return { error: `Row ${rowNum}: invalid category "${cols[2]}".` };
  }
  if (!VALID_SUPPLIERS.has(cols[3] as SupplierId)) {
    return { error: `Row ${rowNum}: invalid supplier "${cols[3]}".` };
  }

  const unitCost = parseStrictPositive(cols[4], 1, 500_000);
  const stopCost = parseStrictPositive(cols[5], 1_000, 10_000_000);
  const mean = parseStrictPositive(cols[6], 1, 50_000);
  const std = parseStrictPositive(cols[7], 0, 20_000);
  const lead = parseStrictPositive(cols[8], 1, 60);
  const stock = parseStrictPositive(cols[9], 0, 1_000_000);
  if ([unitCost, stopCost, mean, std, lead, stock].some((v) => v === null)) {
    return { error: `Row ${rowNum}: invalid or out-of-range numeric value.` };
  }

  seen.add(id);
  const supplierId = cols[3] as SupplierId;
  return {
    sku: {
      id: id.slice(0, 32),
      name: name.slice(0, 60),
      category: cols[2] as SkuCategory,
      supplierId,
      isImported: supplierId === "SUP-IMPORT",
      customerIds: ["CUST-PUNE-MOTORS"] as readonly CustomerId[],
      unitCostInr: unitCost as number,
      holdingCostPct: 0.2,
      orderCostInr: 500,
      lineStopCostPerDayInr: stopCost as number,
      dailyDemandMean: mean as number,
      dailyDemandStd: std as number,
      baseLeadTimeDays: Math.round(lead as number),
      currentStock: Math.round(stock as number),
      onOrderQty: 0,
      onOrderEtaDays: 0,
    },
  };
}

/** Parses and strictly validates StockShield-format inventory CSV (max 20 KB, 40 SKUs). */
export function parseAndValidateSkuCsv(
  csvText: string
): { ok: true; skus: SkuItem[]; summary: CsvImportSummary } | { ok: false; error: string } {
  if (new Blob([csvText]).size > MAX_CSV_BYTES) {
    return { ok: false, error: "CSV file exceeds 20 KB limit." };
  }
  const lines = csvText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) {
    return { ok: false, error: "CSV must include a header row and at least 1 SKU row." };
  }

  const rows = lines.slice(1, MAX_CUSTOM_SKUS + 1);
  const skus: SkuItem[] = [];
  const rejectedReasons: string[] = [];
  const seen = new Set<string>();
  const suppliers = new Set<string>();

  for (let i = 0; i < rows.length; i++) {
    const res = parseRowToSku(parseCsvLine(rows[i]), i + 2, seen);
    if (res.sku) {
      skus.push(res.sku);
      suppliers.add(res.sku.supplierId);
    } else if (res.error) {
      rejectedReasons.push(res.error);
    }
  }

  if (skus.length === 0) {
    return { ok: false, error: rejectedReasons[0] ?? "No valid SKU rows found." };
  }
  return {
    ok: true,
    skus,
    summary: {
      rowsDetected: rows.length,
      validCount: skus.length,
      rejectedReasons,
      suppliersCount: suppliers.size,
    },
  };
}

function sanitizeOneSku(item: unknown): SkuItem | null {
  if (!item || typeof item !== "object") return null;
  const r = item as Record<string, unknown>;
  if (typeof r.id !== "string" || typeof r.name !== "string") return null;
  const id = r.id.trim().slice(0, 32);
  const name = r.name.trim().slice(0, 60);
  if (!id || !name) return null;
  return {
    id,
    name,
    category: VALID_CATEGORIES.has(r.category as SkuCategory) ? (r.category as SkuCategory) : "Fasteners",
    supplierId: VALID_SUPPLIERS.has(r.supplierId as SupplierId) ? (r.supplierId as SupplierId) : "SUP-CHAKAN",
    isImported: Boolean(r.isImported),
    customerIds: ["CUST-PUNE-MOTORS"],
    unitCostInr: parseStrictPositive(String(r.unitCostInr), 1, 500_000) ?? 100,
    holdingCostPct: 0.2,
    orderCostInr: 500,
    lineStopCostPerDayInr: parseStrictPositive(String(r.lineStopCostPerDayInr), 1_000, 10_000_000) ?? 300_000,
    dailyDemandMean: parseStrictPositive(String(r.dailyDemandMean), 1, 50_000) ?? 50,
    dailyDemandStd: parseStrictPositive(String(r.dailyDemandStd), 0, 20_000) ?? 8,
    baseLeadTimeDays: Math.round(parseStrictPositive(String(r.baseLeadTimeDays), 1, 60) ?? 4),
    currentStock: Math.round(parseStrictPositive(String(r.currentStock), 0, 1_000_000) ?? 500),
    onOrderQty: 0,
    onOrderEtaDays: 0,
  };
}

/** Validates structured customSkus sent to /api/simulate (capped at 40). */
export function sanitizeCustomSkus(raw: unknown): SkuItem[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const out: SkuItem[] = [];
  const seen = new Set<string>();
  for (const item of raw.slice(0, MAX_CUSTOM_SKUS)) {
    const sku = sanitizeOneSku(item);
    if (sku && !seen.has(sku.id)) {
      seen.add(sku.id);
      out.push(sku);
    }
  }
  return out.length > 0 ? out : null;
}
