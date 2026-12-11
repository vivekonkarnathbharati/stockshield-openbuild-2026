export type SkuCategory =
  | "Fasteners"
  | "Bearings"
  | "Gaskets"
  | "Sensors"
  | "Housings";

export type SupplierId =
  | "SUP-CHAKAN"
  | "SUP-PCMC"
  | "SUP-TALEGAON"
  | "SUP-IMPORT";

export type CustomerId =
  | "CUST-PUNE-MOTORS"
  | "CUST-BAJAJ-TIER1"
  | "CUST-CHAKAN-EV";

export type ShockTargetType = "sku" | "supplier" | "category" | "customer";

export type ServiceLevel = 90 | 95 | 99;
export type VoiceLang = "en-IN" | "hi-IN" | "mr-IN";
export type ThemeMode = "dark" | "light";

export interface SkuItem {
  id: string;
  name: string;
  category: SkuCategory;
  supplierId: SupplierId;
  isImported: boolean;
  customerIds: readonly CustomerId[];
  unitCostInr: number;
  holdingCostPct: number;
  orderCostInr: number;
  lineStopCostPerDayInr: number;
  dailyDemandMean: number;
  dailyDemandStd: number;
  baseLeadTimeDays: number;
  currentStock: number;
  onOrderQty: number;
  onOrderEtaDays: number;
}

export interface SupplyShock {
  targetType: ShockTargetType;
  targetId: string;
  delayDays: number;
  demandMultiplier: number;
  evidenceQuote: string;
}

export interface AuditEntry {
  target: string;
  proposed: string;
  status: "accepted" | "clamped" | "rejected";
  reason: string;
  evidenceQuote?: string;
}

export interface ValidationResult {
  shocks: SupplyShock[];
  auditLog: AuditEntry[];
  rejectedCount: number;
}

export interface AbcXyzClass {
  abc: "A" | "B" | "C";
  xyz: "X" | "Y" | "Z";
  combined: string;
  annualValueInr: number;
  cv: number;
}

export interface InventoryMetrics {
  eoq: number;
  safetyStock: number;
  reorderPoint: number;
  daysOfCover: number;
  effectiveLeadTimeDays: number;
  effectiveDailyDemand: number;
}

export interface DailyBand {
  day: number;
  p10: number;
  p50: number;
  p90: number;
}

export interface SkuSimulation {
  skuId: string;
  stockoutProbBefore: number;
  stockoutProbAfter: number;
  expectedStockoutDaysBefore?: number;
  expectedStockoutDaysAfter?: number;
  expectedLossBeforeInr: number;
  expectedLossAfterInr: number;
  bandsBefore: DailyBand[];
  bandsAfter?: DailyBand[];
}

export interface PoRecommendation {
  skuId: string;
  skuName: string;
  supplierId: SupplierId;
  category: SkuCategory;
  orderQty: number;
  totalCostInr: number;
  etaDays: number;
  isExpedited: boolean;
  stockoutProbBefore: number;
  stockoutProbAfter: number;
  expectedStockoutDaysBefore?: number;
  expectedStockoutDaysAfter?: number;
  expectedLossAvoidedInr: number;
  benefitPerRupee: number;
}

export interface NormalBaseline {
  weightedRiskPct: number;
  atRiskSkuCount: number;
  expectedLossInr: number;
}

export interface SimulationSummary {
  budgetInr: number;
  capitalUsedInr: number;
  expeditedEnabled: boolean;
  baselineNormal?: NormalBaseline;
  weightedRiskBeforePct: number;
  weightedRiskAfterPct: number;
  expectedStockoutDaysBefore?: number;
  expectedStockoutDaysAfter?: number;
  expectedLossBeforeInr: number;
  expectedLossAfterInr: number;
  expectedLossAvoidedInr: number;
  skusProtectedCount: number;
  probReducedCount: number;
  atRiskSkuCount: number;
  simulationIterations: number;
  recommendations: PoRecommendation[];
  frontierSteps?: Array<{ skuId: string; skuName: string; totalCostInr: number; expectedLossAvoidedInr: number }>;
  skuResults: Record<string, SkuSimulation>;
  abcXyzMap: Record<string, AbcXyzClass>;
  metricsMap: Record<string, InventoryMetrics>;
}

export interface PresetScenario {
  id: string;
  label: string;
  badge: string;
  description: string;
  budgetInr: number;
  serviceLevel: ServiceLevel;
  sampleMessage: string;
  shocks: SupplyShock[];
}

export interface AnalyzeResponse {
  shocks: SupplyShock[];
  auditLog: AuditEntry[];
  source: "gemini" | "fallback";
  fallbackReason?: string;
  simulation: SimulationSummary;
  explanationBullets: string[];
  explanationSource: "gemini" | "template";
}

export interface WhatIfScenarioParams {
  shocks: SupplyShock[];
  budgetInr: number;
  serviceLevel: ServiceLevel;
  allowExpedited: boolean;
  interpretationSummary: string;
}

export interface WhatIfDeltaSummary {
  riskBeforeScenarioPct: number;
  riskAfterScenarioPct: number;
  lossAvoidedBeforeInr: number;
  lossAvoidedAfterInr: number;
  recommendedPosCount: number;
  capitalUsedInr: number;
}

export interface WhatIfResponse {
  query: string;
  model: string;
  source: "gemini" | "fallback";
  fallbackReason?: string;
  auditLog: AuditEntry[];
  scenario: WhatIfScenarioParams;
  delta: WhatIfDeltaSummary;
  mitigationSteps: string[];
  negotiationDraft: string;
  simulation: SimulationSummary;
}
