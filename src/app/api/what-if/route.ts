import { NextResponse } from "next/server";
import { buildWhatIfDelta, parseWhatIfQuery, synthesizeWhatIfAdvice } from "@/lib/ai/whatIf";
import { DEFAULT_GEMINI_MODEL, MAX_WHAT_IF_CHARS } from "@/lib/constants";
import { runSimulationAndOptimize } from "@/lib/engine/knapsack";
import {
  buildOptimizeInput,
  extractSimParams,
  guardJsonPost,
  jsonError,
  NO_STORE,
} from "@/lib/security/simParams";
import { hasPromptInjection, validateStructuredShocks } from "@/lib/security/validator";
import type { WhatIfResponse } from "@/lib/types";

export const maxDuration = 30;

export async function POST(req: Request) {
  const guarded = await guardJsonPost(req);
  if (!guarded.ok) return guarded.response;

  const query = typeof guarded.data.query === "string" ? guarded.data.query.trim() : "";
  if (!query) return jsonError("What-If scenario query cannot be empty.", 400);
  if (query.length > MAX_WHAT_IF_CHARS) {
    return jsonError(`What-If query exceeds ${MAX_WHAT_IF_CHARS} character limit.`, 400);
  }
  if (hasPromptInjection(query)) {
    return jsonError("Suspicious instructions detected. Please submit a clean scenario question.", 400);
  }

  const p = extractSimParams(guarded.data);
  const skuIds = p.activeSkus.map((s) => s.id);
  const currentShocks = validateStructuredShocks(guarded.data.currentShocks, skuIds).shocks;

  const parsed = await parseWhatIfQuery(
    query,
    {
      budgetInr: p.budgetInr,
      serviceLevel: p.serviceLevel,
      allowExpedited: p.allowExpedited,
      shocks: currentShocks,
    },
    skuIds
  );

  const beforeSim = runSimulationAndOptimize(buildOptimizeInput(p, currentShocks));
  const afterSim = runSimulationAndOptimize({
    ...buildOptimizeInput(p, parsed.scenario.shocks),
    budgetInr: parsed.scenario.budgetInr,
    serviceLevel: parsed.scenario.serviceLevel,
    allowExpedited: parsed.scenario.allowExpedited,
  });

  const delta = buildWhatIfDelta(beforeSim, afterSim);
  const advice = await synthesizeWhatIfAdvice({
    query,
    source: parsed.source,
    beforeSim,
    afterSim,
    scenario: parsed.scenario,
  });

  const payload: WhatIfResponse = {
    query,
    model: process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL,
    source: parsed.source,
    fallbackReason: parsed.fallbackReason,
    auditLog: parsed.auditLog,
    scenario: parsed.scenario,
    delta,
    mitigationSteps: advice.mitigationSteps,
    negotiationDraft: advice.negotiationDraft,
    simulation: afterSim,
  };
  return NextResponse.json(payload, { status: 200, headers: NO_STORE });
}
