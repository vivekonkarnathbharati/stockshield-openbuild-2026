"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PRESET_SCENARIOS } from "@/data/presets";
import { SKUS } from "@/data/skus";
import { buildTemplateBullets } from "@/lib/ai/template";
import { parseAndValidateSkuCsv } from "@/lib/engine/csvImport";
import {
  buildInitialAudit,
  buildSimKey,
  downloadPoCsv,
  fetchAnalysis,
  fetchSimulation,
  readUrlScenario,
  writeUrlScenario,
  type WorkspaceState,
} from "@/hooks/stockShieldApi";
import type { ServiceLevel, SimulationSummary, VoiceLang, WhatIfResponse } from "@/lib/types";

const INITIAL_PRESET = PRESET_SCENARIOS[1];

function createInitialState(initialSimulation: SimulationSummary): WorkspaceState {
  return {
    activePresetId: INITIAL_PRESET.id, budgetInr: INITIAL_PRESET.budgetInr, serviceLevel: INITIAL_PRESET.serviceLevel,
    allowExpedited: false, expeditedEtaDays: 3, expeditedPremiumPct: 25, simIterations: 500, voiceLang: "en-IN",
    shocks: INITIAL_PRESET.shocks, message: INITIAL_PRESET.sampleMessage,
    selectedSkuId: initialSimulation.recommendations[0]?.skuId ?? "SKU-001", activeSkus: SKUS, isCustomCatalog: false,
    csvSummary: null, auditLog: buildInitialAudit(INITIAL_PRESET), source: "preset", fallbackReason: undefined,
    explanationBullets: buildTemplateBullets(initialSimulation), explanationSource: "template", simulation: initialSimulation,
  };
}

function buildSimpleSetters(
  setSt: React.Dispatch<React.SetStateAction<WorkspaceState>>,
  setCsvError: (e: string | null) => void,
  setError: (e: string | null) => void
) {
  return {
    selectPreset: (presetId: string) => {
      const found = PRESET_SCENARIOS.find((p) => p.id === presetId);
      if (!found) return;
      setError(null);
      setSt((p) => ({
        ...p, activePresetId: found.id, budgetInr: found.budgetInr, serviceLevel: found.serviceLevel,
        shocks: found.shocks, message: found.sampleMessage, auditLog: buildInitialAudit(found),
        source: "preset", fallbackReason: undefined,
      }));
    },
    importCsvText: (text: string) => {
      const parsed = parseAndValidateSkuCsv(text);
      if (!parsed.ok) return setCsvError(parsed.error);
      setCsvError(null);
      setSt((p) => ({ ...p, activeSkus: parsed.skus, isCustomCatalog: true, csvSummary: parsed.summary, selectedSkuId: parsed.skus[0].id }));
    },
    resetCatalog: () => { setCsvError(null); setSt((p) => ({ ...p, activeSkus: SKUS, isCustomCatalog: false, csvSummary: null, selectedSkuId: "SKU-001" })); },
    loadExample: () => setSt((p) => ({ ...p, message: PRESET_SCENARIOS[0].sampleMessage })),
    setMessage: (message: string) => setSt((p) => ({ ...p, message })),
    setBudgetInr: (budgetInr: number) => setSt((p) => ({ ...p, budgetInr })),
    setServiceLevel: (serviceLevel: ServiceLevel) => setSt((p) => ({ ...p, serviceLevel })),
    toggleExpedited: () => setSt((p) => ({ ...p, allowExpedited: !p.allowExpedited })),
    setSimIterations: (simIterations: number) => setSt((p) => ({ ...p, simIterations })),
    setExpeditedEtaDays: (expeditedEtaDays: number) => setSt((p) => ({ ...p, expeditedEtaDays })),
    setExpeditedPremiumPct: (expeditedPremiumPct: number) => setSt((p) => ({ ...p, expeditedPremiumPct })),
    setVoiceLang: (voiceLang: VoiceLang) => setSt((p) => ({ ...p, voiceLang })),
    setSelectedSkuId: (selectedSkuId: string) => setSt((p) => ({ ...p, selectedSkuId })),
    removeShock: (idx: number) => setSt((p) => ({ ...p, activePresetId: "custom", shocks: p.shocks.filter((_, i) => i !== idx) })),
  };
}

interface SimulationSyncArgs {
  st: WorkspaceState;
  stRef: React.RefObject<WorkspaceState>;
  syncedKeyRef: React.RefObject<string>;
  syncSeqRef: React.RefObject<number>;
  abortRef: React.RefObject<AbortController | null>;
  setSt: React.Dispatch<React.SetStateAction<WorkspaceState>>;
  setRecalculating: (v: boolean) => void;
  setSimError: (e: string | null) => void;
}

function useSimulationSync(args: SimulationSyncArgs) {
  const { st, stRef, syncedKeyRef, syncSeqRef, abortRef, setSt, setRecalculating, setSimError } = args;
  const simKey = useMemo(() => buildSimKey(st), [st]);
  useEffect(() => {
    if (simKey === syncedKeyRef.current) return;
    syncedKeyRef.current = simKey;
    const seq = ++syncSeqRef.current;
    const t = setTimeout(async () => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setRecalculating(true);
      setSimError(null);
      const res = await fetchSimulation(stRef.current, ctrl.signal);
      if (seq !== syncSeqRef.current) return;
      setRecalculating(false);
      if (!res.ok) { if (!("aborted" in res && res.aborted)) setSimError(res.error); return; }
      setSt((p) => ({ ...p, simulation: res.simulation, explanationBullets: res.explanationBullets, explanationSource: "template", selectedSkuId: res.simulation.recommendations[0]?.skuId ?? p.selectedSkuId }));
    }, 260);
    return () => clearTimeout(t);
  }, [simKey, stRef, syncedKeyRef, syncSeqRef, abortRef, setSt, setRecalculating, setSimError]);
}

function useUrlScenarioSync(st: WorkspaceState, stRef: React.RefObject<WorkspaceState>, setSt: React.Dispatch<React.SetStateAction<WorkspaceState>>) {
  useEffect(() => {
    const fromUrl = readUrlScenario();
    if (fromUrl) queueMicrotask(() => setSt((p) => ({ ...p, ...fromUrl })));
  }, [setSt]);
  useEffect(() => {
    const t = setTimeout(() => writeUrlScenario(stRef.current), 300);
    return () => clearTimeout(t);
  }, [st.activePresetId, st.shocks, st.budgetInr, st.serviceLevel, st.allowExpedited, stRef]);
}

function buildAnalyzePatch(
  latest: WorkspaceState,
  data: Awaited<ReturnType<typeof fetchAnalysis>> & { ok: true }
): WorkspaceState {
  return {
    ...latest,
    activePresetId: "custom",
    shocks: data.data.shocks,
    auditLog: data.data.auditLog,
    source: data.data.source,
    fallbackReason: data.data.fallbackReason,
    simulation: data.data.simulation,
    explanationBullets: data.data.explanationBullets,
    explanationSource: data.data.explanationSource,
    selectedSkuId: data.data.simulation.recommendations[0]?.skuId ?? latest.selectedSkuId,
  };
}

function buildWhatIfPatch(latest: WorkspaceState, res: WhatIfResponse): WorkspaceState {
  return {
    ...latest,
    activePresetId: "custom",
    shocks: res.scenario.shocks,
    budgetInr: res.scenario.budgetInr,
    serviceLevel: res.scenario.serviceLevel,
    allowExpedited: res.scenario.allowExpedited,
    message: res.query,
    auditLog: res.auditLog.length > 0 ? res.auditLog : latest.auditLog,
    source: res.source,
    fallbackReason: res.fallbackReason,
    simulation: res.simulation,
    explanationBullets: res.mitigationSteps,
    explanationSource: res.source === "gemini" ? "gemini" : "template",
    selectedSkuId: res.simulation.recommendations[0]?.skuId ?? latest.selectedSkuId,
  };
}

export function useStockShield(initialSimulation: SimulationSummary) {
  const [st, setSt] = useState<WorkspaceState>(() => createInitialState(initialSimulation));
  const [loading, setLoading] = useState(false);
  const [recalculating, setRecalculating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [simError, setSimError] = useState<string | null>(null);
  const [csvError, setCsvError] = useState<string | null>(null);
  const syncSeqRef = useRef(0);
  const analyzeSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const syncedKeyRef = useRef<string>(buildSimKey(st));
  const stRef = useRef(st);
  useEffect(() => { stRef.current = st; });
  useUrlScenarioSync(st, stRef, setSt);

  useSimulationSync({ st, stRef, syncedKeyRef, syncSeqRef, abortRef, setSt, setRecalculating, setSimError });

  const applyPatchImmediate = useCallback((nextPatch: WorkspaceState) => {
    abortRef.current?.abort();
    syncSeqRef.current += 1;
    setRecalculating(false);
    syncedKeyRef.current = buildSimKey(nextPatch);
    setSt(nextPatch);
  }, []);

  const analyzeMessage = useCallback(async () => {
    const cur = stRef.current;
    const trimmed = cur.message.trim();
    if (!trimmed) return setError("Please paste a supplier email or disruption note first.");
    const aSeq = ++analyzeSeqRef.current;
    setLoading(true);
    setError(null);
    const result = await fetchAnalysis(cur, trimmed);
    if (aSeq !== analyzeSeqRef.current) return;
    setLoading(false);
    if (!result.ok) return setError(result.error);
    applyPatchImmediate(buildAnalyzePatch(stRef.current, result));
  }, [applyPatchImmediate]);

  const resetAll = useCallback(() => {
    analyzeSeqRef.current += 1;
    setError(null);
    setSimError(null);
    setCsvError(null);
    applyPatchImmediate(createInitialState(initialSimulation));
  }, [applyPatchImmediate, initialSimulation]);

  const simpleSetters = useMemo(() => buildSimpleSetters(setSt, setCsvError, setError), []);
  const exportCsv = useCallback(() => downloadPoCsv(stRef.current.simulation.recommendations), []);
  const applyWhatIfResult = useCallback(
    (res: WhatIfResponse) => applyPatchImmediate(buildWhatIfPatch(stRef.current, res)),
    [applyPatchImmediate]
  );

  return {
    ...st, loading, recalculating, error, simError, csvError,
    analyzeMessage, applyWhatIfResult, resetAll, ...simpleSetters, exportCsv,
  };
}
