"use client";

import { memo } from "react";
import { PanelLeftClose, PanelLeftOpen, Sparkles } from "lucide-react";
import { StockShieldLogo } from "@/components/StockShieldLogo";

interface HeaderBarProps {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  recalculating: boolean;
  simIterations: number;
  activePresetLabel: string;
  onExplainScreen?: () => void;
}

export const HeaderBar = memo(function HeaderBar({
  sidebarOpen,
  onToggleSidebar,
  recalculating,
  simIterations,
  activePresetLabel,
  onExplainScreen,
}: HeaderBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
      <div className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={sidebarOpen ? "Hide controls sidebar" : "Show controls sidebar"}
            aria-expanded={sidebarOpen}
            aria-controls="controls-sidebar"
            title={sidebarOpen ? "Hide controls sidebar" : "Show controls sidebar"}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {sidebarOpen ? <PanelLeftClose className="h-4 w-4" aria-hidden="true" /> : <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />}
            <span className="sm:hidden">Controls</span>
          </button>
          <StockShieldLogo className="h-9 w-9 shrink-0" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-slate-900">StockShield</h1>
              <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#4f46e5]">
                AI OpenBuild 2026 · What-If Copilot
              </span>
            </div>
            <p className="text-xs text-slate-600">Protecting Production. Empowering Decisions.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {onExplainScreen && (
            <button
              type="button"
              onClick={onExplainScreen}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 font-semibold text-[#4f46e5] transition hover:bg-slate-50"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Explain Screen</span>
            </button>
          )}
          <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-semibold text-slate-700">
            {activePresetLabel}
          </span>
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono font-semibold ${recalculating ? "border-indigo-200 bg-indigo-50 text-[#4f46e5]" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
            <span className={`h-2 w-2 rounded-full ${recalculating ? "animate-pulse bg-[#4f46e5]" : "bg-emerald-500"}`} aria-hidden="true" />
            {recalculating ? `Recalculating ${simIterations}...` : `Ready · ${simIterations} CRN`}
          </span>
        </div>
      </div>
    </header>
  );
});
