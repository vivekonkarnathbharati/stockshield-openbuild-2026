import type { CustomerId, ServiceLevel, SkuCategory, SupplierId, VoiceLang } from "@/lib/types";

export const HORIZON_DAYS = 30;
export const MAX_MESSAGE_CHARS = 6_000;
export const MAX_BODY_BYTES = 20_480;

export const MIN_DELAY_DAYS = 0;
export const MAX_DELAY_DAYS = 90;
export const MIN_DEMAND_MULT = 0.5;
export const MAX_DEMAND_MULT = 3.0;
export const MAX_SHOCKS = 5;

export const MIN_SIM_ITERATIONS = 50;
export const DEFAULT_SIM_ITERATIONS = 500;
export const MAX_SIM_ITERATIONS = 1000;
export const DEFAULT_BASE_SEED = 20261208;

export const SKU_CATEGORIES: readonly SkuCategory[] = [
  "Fasteners",
  "Bearings",
  "Gaskets",
  "Sensors",
  "Housings",
];

export const SUPPLIER_IDS: readonly SupplierId[] = [
  "SUP-CHAKAN",
  "SUP-PCMC",
  "SUP-TALEGAON",
  "SUP-IMPORT",
];

export const CUSTOMER_IDS: readonly CustomerId[] = [
  "CUST-PUNE-MOTORS",
  "CUST-BAJAJ-TIER1",
  "CUST-CHAKAN-EV",
];

export const SERVICE_LEVELS: readonly ServiceLevel[] = [90, 95, 99];
export const MAX_BUDGET_INR = 2_000_000;
export const MAX_WHAT_IF_CHARS = 1_500;
export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

export const VOICE_LANG_OPTIONS: ReadonlyArray<{
  value: VoiceLang;
  shortLabel: string;
  longLabel: string;
}> = [
  { value: "en-IN", shortLabel: "EN / Hinglish", longLabel: "English / Hinglish (en-IN)" },
  { value: "hi-IN", shortLabel: "Hindi (hi-IN)", longLabel: "Hindi (hi-IN)" },
  { value: "mr-IN", shortLabel: "Marathi (mr-IN)", longLabel: "Marathi (mr-IN)" },
];
