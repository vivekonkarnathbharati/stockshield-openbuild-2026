"use client";

import { useCallback, useState } from "react";
import dynamic from "next/dynamic";
import { AiTransparencyCard } from "@/components/AiTransparencyCard";
import { AuditPanel } from "@/components/AuditPanel";
import { BudgetFrontier } from "@/components/BudgetFrontier";
import { ContinuityTimeline } from "@/components/ContinuityTimeline";
import { DisruptionPanel } from "@/components/DisruptionPanel";
import { FanChart } from "@/components/FanChart";
import { HeaderBar } from "@/components/HeaderBar";
import { ImpactStrip } from "@/components/ImpactStrip";
import { PoTable } from "@/components/PoTable";
import { Sidebar } from "@/components/Sidebar";
import { ThreeStageStrip } from "@/components/ThreeStageStrip";
import { WhatIfCopilotPanel } from "@/components/WhatIfCopilotPanel";
import {
  useResponsiveSidebar,
  useThemeMode,
  WorkspaceModals,
  WorkspaceTabBar,
  type WorkspaceTab,
} from "@/components/WorkspaceShell";
import { PRESET_SCENARIOS } from "@/data/presets";
import { useStockShield } from "@/hooks/useStockShield";
import type { SimulationSummary } from "@/lib/types";

const PortfolioMatrixTab = dynamic(
  () => import("@/components/PortfolioMatrixTab").then((m) => m.PortfolioMatrixTab),
  { loading: () => <p className="rounded-xl border border-slate-200 bg-white p-6 text-xs text-slate-500">Loading portfolio matrix...</p> }
);
const SkuCatalogTab = dynamic(
  () => import("@/components/SkuCatalogTab").then((m) => m.SkuCatalogTab),
  { loading: () => <p className="rounded-xl border border-slate-200 bg-white p-6 text-xs text-slate-500">Loading SKU catalog...</p> }
);

function SimulatorTabView({ s }: { s: ReturnType<typeof useStockShield> }) {
  const skuResult = s.simulation.skuResults[s.selectedSkuId] ?? Object.values(s.simulation.skuResults)[0];
  const skuMetrics = s.simulation.metricsMap[s.selectedSkuId] ?? Object.values(s.simulation.metricsMap)[0];
  const selectedRec = s.simulation.recommendations.find((r) => r.skuId === s.selectedSkuId);

  return (
    <div className="flex flex-col gap-5">
      <ThreeStageStrip simulation={s.simulation} />
      <DisruptionPanel
        message={s.message} onMessageChange={s.setMessage} onAnalyze={s.analyzeMessage} onLoadExample={s.loadExample}
        loading={s.loading} error={s.error} voiceLang={s.voiceLang} onVoiceLangChange={s.setVoiceLang}
        shocks={s.shocks} onRemoveShock={s.removeShock}
      />
      <WhatIfCopilotPanel
        shocks={s.shocks} budgetInr={s.budgetInr} serviceLevel={s.serviceLevel}
        allowExpedited={s.allowExpedited} expeditedEtaDays={s.expeditedEtaDays}
        expeditedPremiumPct={s.expeditedPremiumPct} simIterations={s.simIterations}
        isCustomCatalog={s.isCustomCatalog} activeSkus={s.activeSkus}
        onApplyScenario={s.applyWhatIfResult}
      />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="xl:col-span-2">
          {skuResult && skuMetrics && (
            <FanChart skus={s.activeSkus} selectedSkuId={s.selectedSkuId} onSelectSku={s.setSelectedSkuId} skuResult={skuResult} metrics={skuMetrics} recommendation={selectedRec} />
          )}
        </div>
        <AuditPanel
          auditLog={s.auditLog} source={s.source} fallbackReason={s.fallbackReason}
          explanationBullets={s.explanationBullets} explanationSource={s.explanationSource}
          simulationIterations={s.simulation.simulationIterations} skuCount={s.activeSkus.length}
          topRecommendation={s.simulation.recommendations[0]}
        />
      </div>
      <ContinuityTimeline skus={s.activeSkus} simulation={s.simulation} />
      <BudgetFrontier
        simulation={s.simulation}
        skus={s.activeSkus}
        budgetInr={s.budgetInr}
        onSelectBudget={s.setBudgetInr}
      />
      <PoTable
        skus={s.activeSkus} recommendations={s.simulation.recommendations} skuResults={s.simulation.skuResults}
        abcXyzMap={s.simulation.abcXyzMap} budgetInr={s.simulation.budgetInr}
        capitalUsedInr={s.simulation.capitalUsedInr} simulation={s.simulation} selectedSkuId={s.selectedSkuId}
        allowExpedited={s.allowExpedited} onEnableExpedited={s.toggleExpedited} onSelectSku={s.setSelectedSkuId}
      />
      <AiTransparencyCard />
    </div>
  );
}

function WorkspaceMain({
  s,
  activeTab,
  onSelectTab,
  onInspectSku,
}: {
  s: ReturnType<typeof useStockShield>;
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onInspectSku: (skuId: string) => void;
}) {
  return (
    <main id="main-content" className="flex min-w-0 flex-1 flex-col gap-5 p-4 sm:p-6">
      <div className="sr-only" aria-live="polite">
        {s.recalculating ? "Recalculating simulation..." : `Simulation ready: weighted risk ${s.simulation.weightedRiskAfterPct}%`}
      </div>
      {s.simError && (
        <p role="alert" className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
          {s.simError} (showing previous result)
        </p>
      )}
      <ImpactStrip simulation={s.simulation} />
      <WorkspaceTabBar activeTab={activeTab} onSelect={onSelectTab} skuCount={s.activeSkus.length} />
      <div id={`panel-${activeTab}`} role="tabpanel" aria-labelledby={`tab-${activeTab}`}>
        {activeTab === "simulator" && <SimulatorTabView s={s} />}
        {activeTab === "matrix" && <PortfolioMatrixTab skus={s.activeSkus} simulation={s.simulation} onInspectSku={onInspectSku} />}
        {activeTab === "catalog" && (
          <SkuCatalogTab
            skus={s.activeSkus} isCustomCatalog={s.isCustomCatalog} csvError={s.csvError} csvSummary={s.csvSummary}
            onImportCsvText={s.importCsvText} onResetCatalog={s.resetCatalog} simulation={s.simulation} onInspectSku={onInspectSku}
          />
        )}
      </div>
    </main>
  );
}

export function StockShieldWorkspace({ initialSimulation }: { initialSimulation: SimulationSummary }) {
  const s = useStockShield(initialSimulation);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("simulator");
  const [activeModal, setActiveModal] = useState<"none" | "settings" | "share" | "explain">("none");
  const [sidebarOpen, setSidebarOpen] = useResponsiveSidebar();
  const { theme, onThemeChange } = useThemeMode();
  const activePresetLabel = PRESET_SCENARIOS.find((p) => p.id === s.activePresetId)?.label ?? "Custom Disruption";

  const { setSelectedSkuId } = s;
  const handleInspectSku = useCallback((skuId: string) => { setSelectedSkuId(skuId); setActiveTab("simulator"); }, [setSelectedSkuId]);
  const toggleSidebar = useCallback(() => setSidebarOpen((p) => !p), [setSidebarOpen]);
  const openSettings = useCallback(() => setActiveModal("settings"), []);
  const openShare = useCallback(() => setActiveModal("share"), []);
  const openExplain = useCallback(() => setActiveModal("explain"), []);
  const closeModal = useCallback(() => setActiveModal("none"), []);

  return (
    <div className="flex min-h-screen w-full flex-col bg-slate-50 text-slate-900">
      <HeaderBar
        sidebarOpen={sidebarOpen} onToggleSidebar={toggleSidebar} recalculating={s.recalculating}
        simIterations={s.simIterations} activePresetLabel={activePresetLabel} onExplainScreen={openExplain}
      />
      <div className="flex w-full flex-1 flex-col lg:flex-row">
        <Sidebar
          open={sidebarOpen} activePresetId={s.activePresetId} onSelectPreset={s.selectPreset}
          budgetInr={s.budgetInr} onBudgetChange={s.setBudgetInr} serviceLevel={s.serviceLevel} onServiceLevelChange={s.setServiceLevel}
          allowExpedited={s.allowExpedited} onToggleExpedited={s.toggleExpedited} expeditedEtaDays={s.expeditedEtaDays}
          expeditedPremiumPct={s.expeditedPremiumPct} onExportCsv={s.exportCsv} hasRecommendations={s.simulation.recommendations.length > 0}
          onOpenSettings={openSettings} onOpenShare={openShare} onResetAll={s.resetAll}
        />
        <WorkspaceMain s={s} activeTab={activeTab} onSelectTab={setActiveTab} onInspectSku={handleInspectSku} />
      </div>
      <WorkspaceModals
        s={s} settingsOpen={activeModal === "settings"} onCloseSettings={closeModal}
        shareOpen={activeModal === "share"} onCloseShare={closeModal}
        explainOpen={activeModal === "explain"} onCloseExplain={closeModal}
        activeTab={activeTab} theme={theme} onThemeChange={onThemeChange} activePresetLabel={activePresetLabel}
      />
      <footer className="border-t border-slate-200 bg-white px-4 py-3 text-center text-xs text-slate-500">
        StockShield · AI OpenBuild 2026 Edition (Base: stockshield-nmiet-2026 + New: Natural-Language What-If Copilot &amp; AI Transparency Panel) · Estimates only
      </footer>
    </div>
  );
}
