# StockShield Architecture (`stockshield-openbuild-2026`)

## Design Principle: AI Translates, Deterministic Engine Decides

StockShield separates natural-language interpretation from numerical optimization so LLMs never fabricate inventory counts, costs, or PO quantities.

```mermaid
flowchart LR
  U[Procurement Lead Input<br/>EN / Hinglish / HI / MR / What-If] --> G[guardJsonPost + Body Limit 20KB]
  G --> P{Injection Check}
  P -- Blocked --> R400[400 Rejected]
  P -- Clean --> AI[Gemini 3.5 Flash-Lite<br/>+ Deterministic Regex Fallback]
  AI --> V[Deterministic Validator<br/>ID Whitelist · Bounds · Evidence]
  V --> MC[CRN Monte Carlo Engine<br/>Float64Array · Paired Box-Muller]
  MC --> K[Marginal-ROI Knapsack<br/>Budget-Capped PO Selector]
  K --> S[Advisories & Briefs<br/>Mitigation · Negotiation · TTS]
```

## Module Boundaries

| Layer | Directory | Responsibility |
| :--- | :--- | :--- |
| **UI Workspace** | `src/components/` | Memoized workspace views, lazy-loaded tabs/modals (`next/dynamic`), Fan Chart, Frontier SVG, What-If Copilot, AI Transparency card |
| **Client State** | `src/hooks/` | Workspace state (`useStockShield`), debounced URL scenario sync, aborted fetch orchestration (`simulationClient` logic) |
| **API Routes** | `src/app/api/` | `POST /api/analyze`, `POST /api/what-if`, `POST /api/simulate`, `POST /api/tts`, `GET /api/health` |
| **AI Layer** | `src/lib/ai/` | Server-only Gemini calls with `AbortSignal` timeout cancellation and zero-key deterministic fallbacks |
| **Quantitative Engine** | `src/lib/engine/` | ABC-XYZ classifier, EOQ/ROP/Safety Stock, 30-day CRN Monte Carlo, baseline LRU-style cache, greedy PO optimizer |
| **Security & Validation** | `src/lib/security/` | Bounded JSON reader, rate limiter, prompt-injection patterns, shock bounds, parameter clamping |

## Performance & Reliability Engineering
- **Two-Stage Simulation Cache:** Baseline SKU demand matrices and PO tiers (`evaluateBaseline`) are cached separately from greedy budget selection (`selectGreedyPos`) using a full catalog signature covering SKU IDs, stock, demand stats, supplier/customer links, costs, and lead times.
- **Lazy Payload & Bundle Splitting:** Unfunded SKUs omit redundant `bandsAfter` arrays (`~40%` payload reduction), while non-default tabs and modals load asynchronously via `next/dynamic`.
- **Static Quality Gates:** ESLint enforces `complexity <= 15`, `max-params <= 5`, `max-lines <= 250`, `max-lines-per-function <= 60`, `no-console: error`, and zero `any` across `src/` (outside `src/__tests__/`).
