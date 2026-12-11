# StockShield — AI What-If Supply Chain Copilot (AI OpenBuild 2026)

> **Pre-Existing Work Disclosure (AI OpenBuild Rules Compliance):**  
> **Pre-existing base:** StockShield deterministic inventory engine, Monte Carlo simulator, and dashboard (`stockshield-nmiet-2026`).  
> **Built new for AI OpenBuild 2026:** **Natural-Language AI What-If Scenario Copilot** (`POST /api/what-if`, `src/lib/ai/whatIf.ts`, `WhatIfCopilotPanel.tsx`), **Mitigation & Supplier-Negotiation Draft Synthesizer**, and the in-app **AI Transparency, Representative I/O & Limitations Panel** (`AiTransparencyCard.tsx`).

**Event:** AI OpenBuild 2026  
**Track:** Practical AI Decision-Support / Supply Chain Copilot  
**Live Application:** https://stockshield-nmiet-2026.vercel.app *(deploy your OpenBuild copy to update)*

---

## 1. Chosen Vertical & Problem Identified

- **Chosen Vertical:** **Industries** (Supply Chain, Inventory Optimization, Predictive Analytics & Intelligent Decision-Making)
- **Target Audience:** Procurement and operations managers at small and medium automotive-component manufacturers (e.g., Pune / Chakan / Talegaon industrial belt) who still rely on spreadsheets and WhatsApp/email supplier updates.
- **Problem Identified:** When a supplier announces a sudden shipment delay while an OEM customer increases orders and working capital is capped, static inventory sheets cannot answer:
  1. Which parts face the highest probability of running out over the next 30 days?
  2. Which low-cost bottleneck part (e.g., a ₹40 Brake Caliper Bolt) could halt a ₹10,00,000/day assembly line?
  3. Which exact Purchase Orders maximize line-stop risk reduction within a fixed ₹ budget?

---

## 2. Proposed Solution

**StockShield** is a lightweight, **disruption-first procurement decision layer** designed to complement existing spreadsheets and ERPs (like Tally or Excel) rather than replace them.

Using an **"AI Proposes, App Decides"** architecture:
1. **Unstructured Input → Structured Shocks:** Gemini (`gemini-3.5-flash-lite`) parses supplier emails or Hinglish WhatsApp notes into a capped array of structured shocks with verbatim evidence quotes.
2. **Deterministic Guardrails:** A TypeScript validator verifies entity IDs (`O(1)` `Set`), clamps numerical bounds, checks normalized evidence quotes against the source message, blocks prompt injections, and logs every decision in a transparent **Audit Panel** (with a deterministic regex fallback if Gemini is unavailable).
3. **Probabilistic Simulation & Optimization:** A pure TypeScript engine computes ABC-XYZ classification, EOQ, Safety Stock, Reorder Points, seeded Common-Random-Numbers (CRN) 30-day Monte Carlo stockout trajectories, and a budget-capped Purchase Order plan.

---

## 3. Problem Statement Alignment Matrix

| Hackathon Requirement | Implemented Behavior | Source File(s) |
| :--- | :--- | :--- |
| **Industries Vertical Alignment** | 32-SKU Pune auto-parts MSME catalog with supplier/customer links & line-stop criticality | `src/data/skus.ts`, `src/data/presets.ts` |
| **Working Functionality & Dynamic Interactions** | 4 Judge Mode presets, sticky collapsible sidebar, live budget slider, Efficiency Frontier ("Snap to Sweet Spot"), Customer Continuity Timeline, Supplier Action Copilot (`English`/`Hinglish`/`Marathi`), Live Screen Briefing (`Explain Screen` with Gemini natural `EN/HI/MR` audio playback), 1-click CFO Brief, custom CSV import, Midnight Navy/Light theme, Share modal | `src/components/*`, `src/hooks/*` |
| **Intelligent Logical Decision-Making** | ABC-XYZ matrix, EOQ, Safety Stock, ROP, seeded CRN Monte Carlo, greedy PO optimizer & Pareto frontier | `src/lib/engine/*.ts`, `src/lib/export/*.ts` |
| **AI Where It Adds Genuine Value** | Gemini shock extraction + isolated executive trade-off brief + natural EN/HI/MR TTS synthesis (`/api/tts`) with `AbortController` timeouts & deterministic fallbacks | `src/lib/ai/*.ts`, `src/app/api/analyze/route.ts`, `src/app/api/tts/route.ts` |
| **Security & Responsible Implementation** | Server-only API key, `20 KB` streaming body cap (`413`), LRU IP rate limiter, validator & quote verification | `src/lib/security/*.ts`, `next.config.ts` |
| **New AI What-If Copilot** | Natural-language scenario translator (`shocks`, `budgetInr`, `serviceLevel`, `allowExpedited`), pre/post risk delta, mitigation bullets & supplier-negotiation draft with deterministic fallback | `src/app/api/what-if/route.ts`, `src/lib/ai/whatIf.ts`, `src/components/WhatIfCopilotPanel.tsx` |
| **AI Transparency & Limitations** | Model disclosure (`gemini-3.5-flash-lite`), representative input→output example, explicit failure modes/constraints & pre-existing work disclosure card | `src/components/AiTransparencyCard.tsx` |
| **Code Quality & Testing** | ESLint enforced (`complexity <= 15`, `max-params <= 5`, `max-lines <= 250`, `max-lines-per-function <= 60`), 45 Vitest/RTL tests across 12 test files + live smoke script | `eslint.config.mjs`, `src/__tests__/*`, `scripts/smoke.ts` |

---

## 4. Approach, Logic & Working Methodology

```mermaid
flowchart LR
  U[User / Manager] -->|Preset or Email| UI[StockShield Dashboard]
  UI -->|POST /api/analyze| SEC[Body Cap 20KB + Rate Limit]
  SEC --> AI[Gemini Shock Parser + Regex Fallback]
  AI -->|Unverified Shocks| VAL[Deterministic Validator + Quote Check]
  VAL -->|Audit Log| UI
  VAL -->|Validated Shocks| ENG[Inventory Engine: ABC-XYZ + EOQ + SS + ROP]
  ENG --> MC[Seeded CRN 30-Day Monte Carlo]
  MC --> OPT[Greedy Budget-Capped PO Optimizer]
  OPT --> EXP[Isolated Trade-Off Explainer + Template Fallback]
  EXP --> UI
```

### Mathematical & Algorithmic Methodology
1. **ABC-XYZ Classification (`abcXyz.ts`):** Precomputed from annual consumption value (`A`: top 70%, `B`: 70–90%, `C`: bottom 10%) and demand coefficient of variation (`X < 0.15`, `Y <= 0.30`, `Z > 0.30`).
2. **Inventory Formulas (`inventoryMath.ts`):**
   - **EOQ:** $\sqrt{\frac{2DS}{H}}$ where $H = \text{unitCost} \times \text{holdingCostPct}$
   - **Safety Stock:** $Z \cdot \sigma_d \cdot \sqrt{L}$ ($Z \in \{1.282, 1.645, 2.326\}$ for `90% / 95% / 99%`)
   - **Reorder Point:** $(\mu_d \cdot L) + SS$
3. **Seeded CRN Monte Carlo (`monteCarlo.ts`):** Uses `mulberry32` and Common Random Numbers (`500` runs over a 30-day horizon; POs with lead time > 30 days never receive credit inside the 30-day window). With shared draws and identical receipt rules, increasing on-hand stock never raises stockout probability.
4. **Budget-Capped PO Optimizer (`knapsack.ts`):** Uses a **2-pass marginal ROI optimizer** (`selectGreedyPos` + `upgradeChosenPos`) evaluating up to 5 candidate PO tiers per SKU (`3-day cover`, `7-day cover`, `0.5× EOQ`, `1× EOQ`, and `service-level ROP target`) plus expedited tiers, deploying available budget via marginal `ΔlossAvoided / Δcost` upgrades.

---

## 5. Technology Stack & Directory Structure

- **Stack:** Next.js 16 (App Router, `output: "standalone"`), React 19, TypeScript, Tailwind CSS, `@google/genai`, Vitest, React Testing Library, Docker / Cloud Run.

```text
src/
├── app/
│   ├── api/{health,simulate,analyze,tts,what-if}/route.ts
│   ├── globals.css
│   ├── icon.svg
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── AiTransparencyCard.tsx
│   ├── AuditDetailModal.tsx
│   ├── AuditPanel.tsx
│   ├── BudgetFrontier.tsx
│   ├── ContinuityTimeline.tsx
│   ├── DisruptionPanel.tsx
│   ├── ExplainScreenModal.tsx
│   ├── FanChart.tsx
│   ├── HeaderBar.tsx
│   ├── ImpactStrip.tsx
│   ├── ModalDialog.tsx
│   ├── PoMessageModal.tsx
│   ├── PoTable.tsx
│   ├── PortfolioMatrixTab.tsx
│   ├── ResidualRiskBar.tsx
│   ├── SettingsModal.tsx
│   ├── ShareModal.tsx
│   ├── Sidebar.tsx
│   ├── SkuCatalogTab.tsx
│   ├── StockShieldLogo.tsx
│   ├── StockShieldWorkspace.tsx
│   ├── ThreeStageStrip.tsx
│   ├── VoiceAndFileBar.tsx
│   ├── WhatIfCopilotPanel.tsx
│   └── WorkspaceShell.tsx
├── data/{presets.ts,skus.ts}
├── hooks/{stockShieldApi.ts,useCopyToClipboard.ts,useStockShield.ts}
├── lib/
│   ├── ai/{client.ts,explainer.ts,parser.ts,template.ts,tts.ts,whatIf.ts}
│   ├── engine/{abcXyz.ts,continuity.ts,csvImport.ts,frontier.ts,inventoryMath.ts,knapsack.ts,knapsackHelpers.ts,monteCarlo.ts}
│   ├── export/{cfoBrief.ts,indicNumbers.ts,poMessageDrafts.ts,screenExplain.ts}
│   ├── security/{bodyLimit.ts,rateLimit.ts,simParams.ts,validator.ts,validatorHelpers.ts}
│   ├── {constants.ts,format.ts,types.ts}
└── __tests__/*.test.{ts,tsx} (12 files, 46 tests)
```

Additional repository engineering docs:
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Mermaid system flow, module boundaries, and performance design
- [SECURITY.md](SECURITY.md) — Prompt-injection defense, bounded stream limits, rate limiting, and security headers

---

## 6. Setup & Verification Commands

```bash
cp .env.example .env.local
# Set GEMINI_API_KEY in .env.local
npm ci
npm run check   # runs typecheck + lint + test + build
```

Live E2E smoke verification:
```bash
SMOKE_URL=https://YOUR-DEPLOYED-URL npm run smoke
```

---

## 7. Assumptions & Known Limitations

- **Synthetic Catalog & Loss Proxy:** All 32 SKUs and ₹ figures are synthetic demonstration data. Displayed financial figures are **estimated SKU-level operational loss proxies** (shared production-line / BOM downtime dependencies are not modeled, so per-SKU sums are not factory-wide additive forecasts).
- **Proportional Customer Demand:** Customer demand multipliers scale all linked SKUs uniformly; production deployment requires a full Bill of Materials (BOM) and product-mix consumption ratios.
- **Demand & Lead-Time Simplifications:** Daily demand uses a non-negative normal approximation; post-shock lead time is deterministic. Cycle service level (Z-score) and 30-day horizon stockout probability are distinct metrics.
- **Greedy Optimizer Heuristic:** Candidate POs are selected greedily by benefit-to-cost ratio, which is fast and transparent but not guaranteed globally optimal like exact dynamic programming.
- **Deployment & Rate-Limit Scope:** Live demo is hosted on **Vercel** (`Dockerfile` with `output: "standalone"` is included for Cloud Run portability). In-memory IP rate limiting (`60 req/min` across `/api/analyze` and `/api/simulate`) is per server instance. Production ESLint rules (`max-lines <= 250`, `complexity <= 15`) are enforced on `src/` excluding `src/__tests__/`.
