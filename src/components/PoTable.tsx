"use client";

import { memo, useState } from "react";
import dynamic from "next/dynamic";
import { Check, Copy, MessageSquareText } from "lucide-react";
import { ResidualRiskBox } from "@/components/ResidualRiskBar";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { buildCfoBrief } from "@/lib/export/cfoBrief";
import type { PoRecommendation, SimulationSummary, SkuItem } from "@/lib/types";

const PoMessageModal = dynamic(() => import("@/components/PoMessageModal").then((m) => m.PoMessageModal));

interface PoTableProps {
  skus: readonly SkuItem[];
  simulation: SimulationSummary;
  selectedSkuId?: string;
  allowExpedited?: boolean;
  onEnableExpedited?: () => void;
  onSelectSku: (skuId: string) => void;
}

function PoRow({ rank, rec, cls, isSelected, onSelectSku, onDraftMessage }: {
  rank: number; rec: PoRecommendation; cls: string; isSelected: boolean; onSelectSku: (skuId: string) => void; onDraftMessage: (rec: PoRecommendation) => void;
}) {
  return (
    <tr className={`border-b border-slate-100 transition hover:bg-indigo-50/50 ${isSelected ? "bg-indigo-50" : ""}`}>
      <td className="py-2 pr-2 font-bold text-slate-500">#{rank}</td>
      <td className="py-2 pr-3">
        <button type="button" onClick={() => onSelectSku(rec.skuId)} className="text-left font-semibold text-slate-900 underline-offset-2 hover:text-[#4f46e5] hover:underline focus-visible:outline-2 focus-visible:outline-[#4f46e5]">
          {rec.skuId} · {rec.skuName}
        </button>
        {isSelected && <span className="ml-1.5 rounded bg-[#4f46e5] px-1.5 py-0.5 text-[10px] font-bold text-white">Inspecting</span>}
      </td>
      <td className="py-2 pr-3"><span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px]">{cls}</span></td>
      <td className="py-2 pr-3">
        {rec.supplierId} ({rec.etaDays}d)
        {rec.isExpedited && <span className="ml-1.5 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-[#4f46e5]">EXPEDITED</span>}
      </td>
      <td className="py-2 pr-3 font-medium">{rec.orderQty.toLocaleString("en-IN")}</td>
      <td className="py-2 pr-3 font-mono">₹{rec.totalCostInr.toLocaleString("en-IN")}</td>
      <td className="py-2 pr-3">
        <div className="flex items-center gap-2">
          <div className="h-2 w-14 overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
            <div style={{ width: `${Math.round(rec.stockoutProbAfter * 100)}%` }} className="h-full bg-[#4f46e5]" />
          </div>
          <span className="font-mono">
            <span className="text-rose-700">{Math.round(rec.stockoutProbBefore * 100)}%</span> →{" "}
            <span className="font-bold text-emerald-700">{Math.round(rec.stockoutProbAfter * 100)}%</span>
            {rec.expectedStockoutDaysBefore !== undefined && rec.expectedStockoutDaysAfter !== undefined && (
              <span className="ml-1.5 text-[11px] text-slate-500">({rec.expectedStockoutDaysBefore}d→{rec.expectedStockoutDaysAfter}d)</span>
            )}
          </span>
        </div>
      </td>
      <td className="py-2 pr-3 font-semibold text-emerald-700">₹{rec.expectedLossAvoidedInr.toLocaleString("en-IN")}</td>
      <td className="py-2 font-bold text-[#4f46e5]">₹{rec.benefitPerRupee.toFixed(1)}</td>
      <td className="py-2 pl-2">
        <button
          type="button"
          onClick={() => onDraftMessage(rec)}
          aria-label={`Draft supplier message for ${rec.skuName}`}
          className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#4f46e5] hover:bg-slate-50"
        >
          <MessageSquareText className="h-3 w-3" aria-hidden="true" />
          Draft Message
        </button>
      </td>
    </tr>
  );
}

function PoTableHeader({
  budgetInr, capitalUsedInr, copiedBrief, onCopyBrief,
}: { budgetInr: number; capitalUsedInr: number; copiedBrief: boolean; onCopyBrief: () => void }) {
  const remaining = Math.max(0, budgetInr - capitalUsedInr);
  const pctUsed = budgetInr > 0 ? Math.min(100, Math.round((capitalUsedInr / budgetInr) * 100)) : 0;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-base font-bold text-slate-900">Budget-Capped Purchase Order Plan</h2>
        <p className="text-xs text-slate-600">Ranked by SKU-level loss proxy avoided per ₹1 spent (select any component to inspect fan chart)</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-col items-end gap-1">
          <p className="text-xs font-semibold text-slate-800">
            Budget Used: {pctUsed}% · ₹{capitalUsedInr.toLocaleString("en-IN")} allocated ·{" "}
            <span className="text-emerald-700">₹{remaining.toLocaleString("en-IN")} remaining</span>
          </p>
          <div className="h-1.5 w-48 overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
            <div style={{ width: `${pctUsed}%` }} className="h-full rounded-full bg-[#4f46e5]" />
          </div>
        </div>
        <button
          type="button"
          onClick={onCopyBrief}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#4f46e5] hover:bg-slate-50"
        >
          {copiedBrief ? <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
          {copiedBrief ? "Copied Brief" : "Copy CFO Brief"}
        </button>
      </div>
    </div>
  );
}

export const PoTable = memo(function PoTable({ skus, simulation, selectedSkuId, allowExpedited, onEnableExpedited, onSelectSku }: PoTableProps) {
  const { recommendations, skuResults, abcXyzMap, budgetInr, capitalUsedInr } = simulation;
  const [draftRec, setDraftRec] = useState<PoRecommendation | null>(null);
  const { copied: copiedBrief, copy } = useCopyToClipboard();

  const handleCopyBrief = () => {
    void copy(buildCfoBrief(simulation));
  };

  return (
    <section aria-label="Recommended Purchase Orders" className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <PoTableHeader budgetInr={budgetInr} capitalUsedInr={capitalUsedInr} copiedBrief={copiedBrief} onCopyBrief={handleCopyBrief} />

      {recommendations.length === 0 ? (
        <p className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
          No purchase orders recommended within the current budget or no SKUs face stockout risk.
        </p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-800">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2 pr-2">Rank</th><th className="py-2 pr-3">SKU & Component</th><th className="py-2 pr-3">Class</th>
                <th className="py-2 pr-3">Supplier (ETA)</th><th className="py-2 pr-3">Order Qty</th><th className="py-2 pr-3">PO Cost</th>
                <th className="py-2 pr-3">Stockout Risk</th><th className="py-2 pr-3">Proxy Loss Avoided</th><th className="py-2">ROI / ₹1</th><th className="py-2 pl-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {recommendations.map((rec, idx) => (
                <PoRow key={rec.skuId} rank={idx + 1} rec={rec} cls={abcXyzMap[rec.skuId]?.combined ?? "—"} isSelected={selectedSkuId === rec.skuId} onSelectSku={onSelectSku} onDraftMessage={setDraftRec} />
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ResidualRiskBox skus={skus} recommendations={recommendations} skuResults={skuResults} allowExpedited={allowExpedited} onEnableExpedited={onEnableExpedited} />
      {draftRec && (
        <PoMessageModal key={draftRec.skuId} open rec={draftRec} onClose={() => setDraftRec(null)} />
      )}
    </section>
  );
});
