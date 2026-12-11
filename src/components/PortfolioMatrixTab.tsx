"use client";

import { memo, useMemo } from "react";
import { CUSTOMER_NAMES, SUPPLIER_NAMES } from "@/data/skus";
import type { CustomerId, SimulationSummary, SkuItem, SupplierId } from "@/lib/types";

interface PortfolioMatrixTabProps {
  skus: readonly SkuItem[];
  simulation: SimulationSummary;
  onInspectSku: (skuId: string) => void;
}

const ABC_ROWS = ["A", "B", "C"] as const;
const XYZ_COLS = ["X", "Y", "Z"] as const;

function fmtSpend(annualInr: number): string {
  if (annualInr >= 100000) return `₹${(annualInr / 100000).toFixed(1)}L / yr`;
  return `₹${Math.round(annualInr / 1000).toLocaleString("en-IN")}k / yr`;
}

function countHealth(skus: readonly SkuItem[], simulation: SimulationSummary, mode: "before" | "after") {
  let critical = 0;
  let watch = 0;
  let healthy = 0;
  for (const sku of skus) {
    const res = simulation.skuResults[sku.id];
    const p = mode === "before" ? (res?.stockoutProbBefore ?? 0) : (res?.stockoutProbAfter ?? 0);
    if (p > 0.5) critical += 1;
    else if (p > 0.05) watch += 1;
    else healthy += 1;
  }
  return { critical, watch, healthy };
}

function HealthBarRow({ label, counts, total }: { label: string; counts: { critical: number; watch: number; healthy: number }; total: number }) {
  const denom = Math.max(1, total);
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs font-semibold text-slate-700">
        <span>{label}</span>
        <span>{counts.critical} Critical · {counts.watch} Watch · {counts.healthy} Healthy</span>
      </div>
      <div className="flex h-5 w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
        <div style={{ width: `${(counts.critical / denom) * 100}%` }} className="bg-rose-600" title={`Critical: ${counts.critical}`} />
        <div style={{ width: `${(counts.watch / denom) * 100}%` }} className="bg-amber-500" title={`Watch: ${counts.watch}`} />
        <div style={{ width: `${(counts.healthy / denom) * 100}%` }} className="bg-emerald-600" title={`Healthy: ${counts.healthy}`} />
      </div>
    </div>
  );
}

function findTopExposedSku(matching: readonly SkuItem[], simulation: SimulationSummary): SkuItem | undefined {
  let top: SkuItem | undefined;
  let maxLoss = -1;
  for (const s of matching) {
    const loss = simulation.skuResults[s.id]?.expectedLossBeforeInr ?? 0;
    if (!top || loss > maxLoss) {
      top = s;
      maxLoss = loss;
    }
  }
  return top;
}

function MatrixCell({ code, matching, simulation, onInspectSku }: { code: string; matching: readonly SkuItem[]; simulation: SimulationSummary; onInspectSku: (skuId: string) => void }) {
  const totalSpend = matching.reduce((sum, s) => sum + (simulation.abcXyzMap[s.id]?.annualValueInr ?? 0), 0);
  const atRisk = matching.filter((s) => (simulation.skuResults[s.id]?.stockoutProbBefore ?? 0) > 0.05).length;
  const topExposed = findTopExposedSku(matching, simulation);
  const tone = atRisk > 0 ? "border-amber-200 bg-amber-50" : matching.length > 0 ? "border-emerald-200 bg-emerald-50" : "border-slate-200 bg-slate-50";

  return (
    <button
      type="button"
      disabled={!topExposed}
      onClick={() => topExposed && onInspectSku(topExposed.id)}
      className={`flex flex-col items-start rounded-xl border p-3 text-left transition hover:border-[#4f46e5] hover:bg-indigo-50/40 disabled:cursor-default disabled:opacity-50 ${tone}`}
    >
      <div className="flex w-full items-center justify-between">
        <span className="rounded bg-[#4f46e5] px-2 py-0.5 font-mono text-xs font-bold text-white">{code}</span>
        <span className="text-xs font-semibold text-slate-700">{matching.length} SKUs</span>
      </div>
      <p className="mt-2 text-sm font-bold text-slate-900">{fmtSpend(totalSpend)}</p>
      <p className="mt-0.5 text-xs text-slate-600">
        {atRisk > 0 ? `${atRisk} at risk · Top: ${topExposed?.id}` : matching.length > 0 ? "All healthy" : "No SKUs"}
      </p>
    </button>
  );
}

function SupplierExposureSection({ skus, simulation }: { skus: readonly SkuItem[]; simulation: SimulationSummary }) {
  const suppliers = (Object.keys(SUPPLIER_NAMES) as SupplierId[])
    .map((supId) => {
      const items = skus.filter((s) => s.supplierId === supId);
      const atRisk = items.filter((s) => (simulation.skuResults[s.id]?.stockoutProbBefore ?? 0) > 0.05).length;
      const proxyLoss = items.reduce((sum, s) => sum + (simulation.skuResults[s.id]?.expectedLossBeforeInr ?? 0), 0);
      const poSpend = simulation.recommendations.filter((r) => r.supplierId === supId).reduce((sum, r) => sum + r.totalCostInr, 0);
      return { supId, name: SUPPLIER_NAMES[supId], count: items.length, atRisk, proxyLoss, poSpend };
    })
    .filter((s) => s.count > 0)
    .sort((a, b) => b.proxyLoss - a.proxyLoss);

  return (
    <section aria-label="Supplier Disruption Exposure" className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <h2 className="text-base font-bold text-slate-900">Supplier Disruption Exposure</h2>
      <p className="mt-0.5 text-xs text-slate-600">Aggregated SKU-level exposure proxy per supplier (not additive factory-wide downtime)</p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-800">
          <thead className="border-b border-slate-200 text-slate-500">
            <tr><th className="py-2 pr-3">Supplier</th><th className="py-2 pr-3">SKUs</th><th className="py-2 pr-3">At Risk</th><th className="py-2 pr-3">SKU Loss Proxy</th><th className="py-2">PO Allocated</th></tr>
          </thead>
          <tbody>
            {suppliers.map((s) => (
              <tr key={s.supId} className="border-b border-slate-100">
                <td className="py-2 pr-3 font-semibold text-slate-900">{s.supId} · {s.name}</td>
                <td className="py-2 pr-3">{s.count}</td>
                <td className="py-2 pr-3 font-semibold text-rose-700">{s.atRisk}</td>
                <td className="py-2 pr-3">₹{s.proxyLoss.toLocaleString("en-IN")}</td>
                <td className="py-2 font-semibold text-[#4f46e5]">₹{s.poSpend.toLocaleString("en-IN")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function CustomerExposureSection({ skus, simulation }: { skus: readonly SkuItem[]; simulation: SimulationSummary }) {
  const customers = (Object.keys(CUSTOMER_NAMES) as CustomerId[])
    .map((custId) => {
      const items = skus.filter((s) => s.customerIds.includes(custId));
      const atRisk = items.filter((s) => (simulation.skuResults[s.id]?.stockoutProbAfter ?? 0) > 0.05).length;
      const proxyAfter = items.reduce((sum, s) => sum + (simulation.skuResults[s.id]?.expectedLossAfterInr ?? 0), 0);
      return { custId, name: CUSTOMER_NAMES[custId], count: items.length, atRisk, proxyAfter };
    })
    .filter((c) => c.count > 0)
    .sort((a, b) => b.proxyAfter - a.proxyAfter);

  return (
    <section aria-label="OEM Customer Exposure" className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <h2 className="text-base font-bold text-slate-900">OEM Customer Exposure (Post-PO Residual)</h2>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {customers.map((c) => (
          <div key={c.custId} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
            <p className="font-bold text-slate-900">{c.name}</p>
            <p className="mt-0.5 font-mono text-[11px] text-slate-500">{c.custId} · {c.count} linked SKUs</p>
            <p className="mt-1.5 text-slate-700">Residual Risk: <strong className={c.atRisk > 0 ? "text-amber-700" : "text-emerald-700"}>{c.atRisk} SKUs</strong> · ₹{c.proxyAfter.toLocaleString("en-IN")}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export const PortfolioMatrixTab = memo(function PortfolioMatrixTab({ skus, simulation, onInspectSku }: PortfolioMatrixTabProps) {
  const before = useMemo(() => countHealth(skus, simulation, "before"), [skus, simulation]);
  const after = useMemo(() => countHealth(skus, simulation, "after"), [skus, simulation]);
  const byCell = useMemo(() => {
    const map = new Map<string, SkuItem[]>();
    for (const sku of skus) {
      const code = simulation.abcXyzMap[sku.id]?.combined ?? "";
      const list = map.get(code);
      if (list) list.push(sku);
      else map.set(code, [sku]);
    }
    return map;
  }, [skus, simulation.abcXyzMap]);

  return (
    <div className="flex flex-col gap-5">
      <section aria-label="Portfolio Stock Health Distribution" className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <h2 className="text-base font-bold text-slate-900">{skus.length}-SKU Stock Health Breakdown (Before vs. After POs)</h2>
        <p className="mt-0.5 text-xs text-slate-600">Critical (&gt;50% stockout risk) · Watch (5–50%) · Healthy (&le;5%)</p>
        <div className="mt-4 space-y-3">
          <HealthBarRow label="Without Recommended POs" counts={before} total={skus.length} />
          <HealthBarRow label="With Recommended POs" counts={after} total={skus.length} />
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5">
        <SupplierExposureSection skus={skus} simulation={simulation} />
        <CustomerExposureSection skus={skus} simulation={simulation} />
      </div>

      <section aria-label="ABC-XYZ Classification Matrix" className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <h2 className="text-base font-bold text-slate-900">ABC-XYZ Inventory Classification Matrix</h2>
        <p className="mt-0.5 text-xs text-slate-600">Annual consumption value (A/B/C) vs. demand volatility CV (X/Y/Z). Click any populated cell to inspect its highest-exposure SKU.</p>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {ABC_ROWS.map((abc) => XYZ_COLS.map((xyz) => (
            <MatrixCell key={`${abc}${xyz}`} code={`${abc}${xyz}`} matching={byCell.get(`${abc}${xyz}`) ?? []} simulation={simulation} onInspectSku={onInspectSku} />
          )))}
        </div>
      </section>
    </div>
  );
});
