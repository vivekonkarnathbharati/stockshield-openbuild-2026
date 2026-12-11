"use client";

import { memo, useCallback, useState } from "react";
import { ArrowRight, Check, Copy, Sparkles, Wand2 } from "lucide-react";
import { fetchWhatIf } from "@/hooks/stockShieldApi";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { MAX_WHAT_IF_CHARS } from "@/lib/constants";
import { fmtInr } from "@/lib/format";
import type {
  ServiceLevel,
  SkuItem,
  SupplyShock,
  WhatIfDeltaSummary,
  WhatIfResponse,
} from "@/lib/types";

interface WhatIfCopilotPanelProps {
  shocks: SupplyShock[];
  budgetInr: number;
  serviceLevel: ServiceLevel;
  allowExpedited: boolean;
  expeditedEtaDays: number;
  expeditedPremiumPct: number;
  simIterations: number;
  isCustomCatalog: boolean;
  activeSkus: readonly SkuItem[];
  onApplyScenario: (result: WhatIfResponse) => void;
}

const SAMPLE_WHAT_IFS: ReadonlyArray<{ label: string; query: string }> = [
  {
    label: "Chakan 10d + 30% spike",
    query:
      "What if Chakan Foundry delays 10 days and Pune Motors demand spikes 30% with a 3 lakh budget?",
  },
  {
    label: "Expedite + ₹4L budget",
    query:
      "What if Nhava Sheva imported sensors delay 12 days and we enable expedited POs with 4 lakh budget?",
  },
  {
    label: "99% SL + PCMC 7d",
    query: "What if PCMC Bearings delays 7 days and we raise service level to 99%?",
  },
];

function DeltaMetricsGrid({
  delta,
  budgetInr,
}: {
  delta: WhatIfDeltaSummary;
  budgetInr: number;
}) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <div className="rounded-md border border-slate-200 bg-white p-2">
        <p className="text-[10px] text-slate-500">Weighted Risk</p>
        <p className="font-mono font-bold text-slate-900">
          {delta.riskBeforeScenarioPct}% → {delta.riskAfterScenarioPct}%
        </p>
      </div>
      <div className="rounded-md border border-slate-200 bg-white p-2">
        <p className="text-[10px] text-slate-500">Loss Avoided</p>
        <p className="font-mono font-bold text-emerald-700">
          {fmtInr(delta.lossAvoidedAfterInr)}
        </p>
      </div>
      <div className="rounded-md border border-slate-200 bg-white p-2">
        <p className="text-[10px] text-slate-500">POs Funded</p>
        <p className="font-mono font-bold text-slate-900">{delta.recommendedPosCount}</p>
      </div>
      <div className="rounded-md border border-slate-200 bg-white p-2">
        <p className="text-[10px] text-slate-500">Budget / Used</p>
        <p className="font-mono font-bold text-slate-900">
          {fmtInr(delta.capitalUsedInr)} / {fmtInr(budgetInr)}
        </p>
      </div>
    </div>
  );
}

function NegotiationDraftBox({ draft }: { draft: string }) {
  const { copied, copy } = useCopyToClipboard();
  return (
    <div className="rounded-md border border-slate-200 bg-white p-2.5">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-slate-800">Supplier Negotiation Draft</span>
        <button
          type="button"
          onClick={() => copy(draft)}
          className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
          {copied ? "Copied" : "Copy Draft"}
        </button>
      </div>
      <pre className="whitespace-pre-wrap font-sans text-[11px] leading-relaxed text-slate-700">
        {draft}
      </pre>
    </div>
  );
}

function WhatIfResultView({
  result,
  onApply,
}: {
  result: WhatIfResponse;
  onApply: (r: WhatIfResponse) => void;
}) {
  const { scenario, delta } = result;
  return (
    <div className="mt-3 space-y-3 rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold text-slate-900">
          {scenario.interpretationSummary}{" "}
          <span className="ml-1 rounded bg-white px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#4f46e5]">
            {result.source} · {result.model}
          </span>
        </p>
        <button
          type="button"
          onClick={() => onApply(result)}
          className="inline-flex items-center gap-1 rounded-md bg-[#4f46e5] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#4338ca]"
        >
          Apply to Live Workspace
          <ArrowRight className="h-3 w-3" aria-hidden="true" />
        </button>
      </div>
      {result.fallbackReason && (
        <p className="rounded border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] text-amber-900">
          <strong>Fallback Active:</strong> {result.fallbackReason}
        </p>
      )}
      <DeltaMetricsGrid delta={delta} budgetInr={scenario.budgetInr} />
      <ul className="space-y-1 text-slate-700">
        {result.mitigationSteps.map((step, i) => (
          <li key={i} className="flex gap-1.5">
            <span className="font-bold text-[#4f46e5]">{i + 1}.</span>
            <span>{step}</span>
          </li>
        ))}
      </ul>
      <NegotiationDraftBox draft={result.negotiationDraft} />
    </div>
  );
}

function SamplePromptBar({ onPick }: { onPick: (q: string) => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <Wand2 className="h-4 w-4 text-[#4f46e5]" aria-hidden="true" />
        <h2 className="text-sm font-bold text-slate-900">AI What-If Scenario Copilot</h2>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {SAMPLE_WHAT_IFS.map((s) => (
          <button
            key={s.label}
            type="button"
            onClick={() => onPick(s.query)}
            className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:border-[#4f46e5]"
          >
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function WhatIfFormBar({
  query,
  loading,
  onQueryChange,
  onRun,
}: {
  query: string;
  loading: boolean;
  onQueryChange: (val: string) => void;
  onRun: () => void;
}) {
  return (
    <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
      <label htmlFor="whatif-query" className="sr-only">
        What-If scenario prompt
      </label>
      <input
        id="whatif-query"
        type="text"
        maxLength={MAX_WHAT_IF_CHARS}
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        placeholder="e.g., What if Pune supplier delays 10 days AND demand spikes 30% with ₹3L budget?"
        className="h-10 flex-1 rounded-lg border border-slate-300 px-3 text-xs text-slate-900 focus:border-[#4f46e5] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20"
      />
      <button
        type="button"
        onClick={onRun}
        disabled={loading}
        className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#4f46e5] px-4 text-xs font-semibold text-white hover:bg-[#4338ca] disabled:opacity-60"
      >
        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
        {loading ? "Simulating..." : "Run What-If AI"}
      </button>
    </div>
  );
}

export const WhatIfCopilotPanel = memo(function WhatIfCopilotPanel(
  props: WhatIfCopilotPanelProps
) {
  const [query, setQuery] = useState(SAMPLE_WHAT_IFS[0].query);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<WhatIfResponse | null>(null);

  const runWhatIf = useCallback(async () => {
    const trimmed = query.trim();
    if (!trimmed) {
      setError("Please enter a What-If scenario question first.");
      return;
    }
    setLoading(true);
    setError(null);
    const res = await fetchWhatIf(props, trimmed);
    setLoading(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setResult(res.data);
  }, [props, query]);

  return (
    <section
      aria-label="AI What-If Scenario Copilot"
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
    >
      <SamplePromptBar onPick={setQuery} />
      <WhatIfFormBar
        query={query}
        loading={loading}
        onQueryChange={setQuery}
        onRun={runWhatIf}
      />
      {error && (
        <p role="alert" className="mt-2 text-xs font-medium text-rose-700">
          {error}
        </p>
      )}
      {result && <WhatIfResultView result={result} onApply={props.onApplyScenario} />}
    </section>
  );
});
