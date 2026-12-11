"use client";

import { memo, useState } from "react";
import { ChevronDown, ChevronUp, Info, ShieldAlert } from "lucide-react";
import { DEFAULT_GEMINI_MODEL } from "@/lib/constants";

function TransparencyDetails() {
  return (
    <div className="mt-3 grid grid-cols-1 gap-3 text-xs md:grid-cols-3">
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
        <h3 className="font-bold text-slate-900">Representative Input → Output</h3>
        <p className="mt-1.5 text-slate-700">
          <strong>Input:</strong> &ldquo;What if Chakan Foundry delays 10 days AND Pune Motors demand
          spikes 30% with ₹3L budget?&rdquo;
        </p>
        <p className="mt-1 text-slate-700">
          <strong>AI Extracted JSON:</strong> <code>SUP-CHAKAN (+10d)</code>,{" "}
          <code>CUST-PUNE-MOTORS (1.3x)</code>, <code>budgetInr: 300000</code>
        </p>
        <p className="mt-1 text-slate-700">
          <strong>Deterministic Engine Output:</strong> Ranked POs, CRN risk delta, and grounded
          supplier negotiation email.
        </p>
      </div>

      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
        <h3 className="font-bold text-amber-950">Failure Cases &amp; Model Constraints</h3>
        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-amber-950">
          <li>
            <strong>Extreme / Unmapped Inputs:</strong> Delays &gt; 90d are clamped to 90d; unknown
            IDs (<code>SUP-MARS</code>) are rejected by <code>validator.ts</code>.
          </li>
          <li>
            <strong>API 429 / Timeout / Offline:</strong> Falls back in &lt;2ms to clause-level
            regex parsing + deterministic templates with <code>fallbackReason</code> shown.
          </li>
          <li>
            <strong>Guardrail Scope:</strong> LLM never computes INR costs or stockout risks; prompt
            injections are blocked pre-LLM (HTTP 400).
          </li>
        </ul>
      </div>

      <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-3">
        <h3 className="flex items-center gap-1 font-bold text-indigo-950">
          <Info className="h-3.5 w-3.5" aria-hidden="true" />
          Pre-Existing Base Disclosure
        </h3>
        <p className="mt-1.5 text-indigo-950">
          <strong>Pre-existing base:</strong> StockShield deterministic Monte Carlo engine, ROI
          knapsack optimizer, and dashboard (<code>stockshield-nmiet-2026</code>).
        </p>
        <p className="mt-1 text-indigo-950">
          <strong>Built for AI OpenBuild 2026:</strong> Natural-Language <code>/api/what-if</code>{" "}
          Scenario Copilot, parameter translator, supplier negotiation draft synthesizer, and this AI
          Transparency &amp; Limitations panel.
        </p>
      </div>
    </div>
  );
}

export const AiTransparencyCard = memo(function AiTransparencyCard() {
  const [expanded, setExpanded] = useState(true);

  return (
    <section
      aria-label="AI Transparency, Limitations, and Pre-Existing Work Disclosure"
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-[#4f46e5]" aria-hidden="true" />
          <h2 className="text-sm font-bold text-slate-900">
            AI Transparency, Limitations &amp; OpenBuild Disclosure
          </h2>
          <span className="rounded border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-mono text-[10px] font-bold text-[#4f46e5]">
            {DEFAULT_GEMINI_MODEL}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
        >
          {expanded ? "Hide Details" : "Show Details"}
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>
      {expanded && <TransparencyDetails />}
    </section>
  );
});
