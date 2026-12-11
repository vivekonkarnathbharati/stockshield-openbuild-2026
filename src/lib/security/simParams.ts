import { NextResponse } from "next/server";
import { SKUS } from "@/data/skus";
import { sanitizeCustomSkus } from "@/lib/engine/csvImport";
import type { OptimizeInput } from "@/lib/engine/knapsack";
import { readBoundedJson } from "@/lib/security/bodyLimit";
import { checkRateLimit } from "@/lib/security/rateLimit";
import type { ServiceLevel, SkuItem, SupplyShock } from "@/lib/types";

const VALID_SERVICE_LEVELS = new Set<number>([90, 95, 99]);
export const NO_STORE = { "Cache-Control": "no-store" };

export function jsonError(error: string, status: number): NextResponse {
  return NextResponse.json({ error }, { status, headers: NO_STORE });
}

function getClientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (fwd) return fwd;
  const realIp = req.headers.get("x-real-ip")?.trim();
  return realIp || "local";
}

export interface ExtractedSimParams {
  budgetInr: number;
  serviceLevel: ServiceLevel;
  allowExpedited: boolean;
  expeditedEtaDays?: number;
  expeditedPremiumPct?: number;
  iterations?: number;
  activeSkus: readonly SkuItem[];
}

export function extractSimParams(data: Record<string, unknown>): ExtractedSimParams {
  const budgetRaw = data.budgetInr;
  const budgetInr =
    typeof budgetRaw === "number" && Number.isFinite(budgetRaw)
      ? Math.min(2_000_000, Math.max(0, budgetRaw))
      : 150_000;
  const slRaw = data.serviceLevel;
  const serviceLevel: ServiceLevel =
    typeof slRaw === "number" && VALID_SERVICE_LEVELS.has(slRaw) ? (slRaw as ServiceLevel) : 95;
  const allowExpedited = Boolean(data.allowExpedited);
  const iterations = typeof data.iterations === "number" && Number.isFinite(data.iterations) ? data.iterations : undefined;
  const expeditedEtaDays = typeof data.expeditedEtaDays === "number" && Number.isFinite(data.expeditedEtaDays) ? data.expeditedEtaDays : undefined;
  const expeditedPremiumPct = typeof data.expeditedPremiumPct === "number" && Number.isFinite(data.expeditedPremiumPct) ? data.expeditedPremiumPct : undefined;
  const activeSkus = sanitizeCustomSkus(data.customSkus) ?? SKUS;
  return { budgetInr, serviceLevel, allowExpedited, expeditedEtaDays, expeditedPremiumPct, iterations, activeSkus };
}

export function buildOptimizeInput(p: ExtractedSimParams, shocks: readonly SupplyShock[]): OptimizeInput {
  return {
    skus: p.activeSkus,
    shocks,
    serviceLevel: p.serviceLevel,
    budgetInr: p.budgetInr,
    allowExpedited: p.allowExpedited,
    expeditedEtaDays: p.expeditedEtaDays,
    expeditedPremiumPct: p.expeditedPremiumPct,
    iterations: p.iterations,
  };
}

export async function guardJsonPost(
  req: Request
): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; response: NextResponse }> {
  if (!checkRateLimit(getClientIp(req))) {
    return { ok: false, response: jsonError("Rate limit exceeded. Please retry in a moment.", 429) };
  }
  const body = await readBoundedJson(req);
  if (!body.ok) {
    return { ok: false, response: jsonError(body.error, body.status) };
  }
  return { ok: true, data: body.data };
}
