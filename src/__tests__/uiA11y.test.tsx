import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StockShieldWorkspace } from "@/components/StockShieldWorkspace";
import { PRESET_SCENARIOS } from "@/data/presets";
import { SKUS } from "@/data/skus";
import { runSimulationAndOptimize } from "@/lib/engine/knapsack";

const INITIAL_SIM = runSimulationAndOptimize({
  skus: SKUS,
  shocks: PRESET_SCENARIOS[1].shocks,
  serviceLevel: PRESET_SCENARIOS[1].serviceLevel,
  budgetInr: PRESET_SCENARIOS[1].budgetInr,
});

describe("StockShieldWorkspace UI & Accessibility", () => {
  it("renders landmarks, aria-live summary, labeled controls, evidence quotes, and keyboard PO buttons", async () => {
    render(<StockShieldWorkspace initialSimulation={INITIAL_SIM} />);

    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(screen.getByRole("tabpanel")).toBeInTheDocument();
    expect(screen.getByLabelText(/Supplier Email, WhatsApp, or Voice Disruption Note/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Working Capital PO Budget/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Inspect SKU/i)).toBeInTheDocument();
    expect(screen.getByRole("table", { name: /Fan chart percentile summary/i })).toBeInTheDocument();
    expect(screen.getAllByText(/Evidence:/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/500 seeded CRN runs/i)).toBeInTheDocument();
    expect(screen.getByText(/Recommended Action:/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Three-Stage Scenario Comparison/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Open simulation settings/i }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    if (INITIAL_SIM.recommendations[0]) {
      const poBtn = screen.getByRole("button", {
        name: new RegExp(INITIAL_SIM.recommendations[0].skuId, "i"),
      });
      expect(poBtn).toBeInTheDocument();
    }
  });

  it("switches Judge Mode presets and updates aria-pressed state", () => {
    render(<StockShieldWorkspace initialSimulation={INITIAL_SIM} />);

    const portBtn = screen.getByRole("button", { name: /Port Customs Hold/i });
    fireEvent.click(portBtn);
    expect(portBtn).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByText(/SUP-IMPORT/i).length).toBeGreaterThanOrEqual(1);
  });

  it("shows validation error when analyzing an empty message", () => {
    render(<StockShieldWorkspace initialSimulation={INITIAL_SIM} />);

    const textarea = screen.getByLabelText(/Supplier Email, WhatsApp, or Voice Disruption Note/i);
    fireEvent.change(textarea, { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: /Analyze Shock/i }));

    expect(screen.getByRole("alert")).toHaveTextContent(/cannot|paste/i);
  });

  it("navigates between Workspace Tabs (Matrix and 32-SKU Catalog) and inspects an SKU", async () => {
    render(<StockShieldWorkspace initialSimulation={INITIAL_SIM} />);

    fireEvent.click(screen.getByRole("tab", { name: /Portfolio & ABC-XYZ Matrix/i }));
    expect(await screen.findByLabelText(/ABC-XYZ Classification Matrix/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /32-SKU Catalog/i }));
    expect(await screen.findByLabelText(/Full 32-SKU Catalog/i)).toBeInTheDocument();

    const inspectButtons = screen.getAllByRole("button", { name: /Inspect Chart/i });
    expect(inspectButtons.length).toBe(32);
    fireEvent.click(inspectButtons[0]);
    expect(screen.getByLabelText(/30-Day Monte Carlo Inventory Fan Chart/i)).toBeInTheDocument();
  });

  it("opens and closes the Live Screen Briefing modal from the header", async () => {
    render(<StockShieldWorkspace initialSimulation={INITIAL_SIM} />);

    fireEvent.click(screen.getByRole("button", { name: /Explain Screen/i }));
    const dialog = await screen.findByRole("dialog", { name: /Live Screen Briefing & Walkthrough/i });
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText(/Executive Summary/i)).toBeInTheDocument();
    expect(screen.getByText(/1\. What You Are Viewing/i)).toBeInTheDocument();

    const langSelect = screen.getByLabelText(/Read aloud language/i);
    fireEvent.change(langSelect, { target: { value: "mr-IN" } });
    expect(screen.getByText(/मॉन्टे कार्लो/i)).toBeInTheDocument();
    fireEvent.change(langSelect, { target: { value: "hi-IN" } });
    expect(screen.getByText(/मोंटे कार्लो/i)).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("renders the AI What-If Scenario Copilot and AI Transparency & Limitations panel", () => {
    render(<StockShieldWorkspace initialSimulation={INITIAL_SIM} />);

    expect(screen.getByLabelText(/AI What-If Scenario Copilot/i)).toBeInTheDocument();
    const whatIfInput = screen.getByLabelText(/What-If scenario prompt/i);
    expect(whatIfInput).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /99% SL \+ PCMC 7d/i }));
    expect(whatIfInput).toHaveValue("What if PCMC Bearings delays 7 days and we raise service level to 99%?");

    expect(screen.getByLabelText(/AI Transparency, Limitations, and Pre-Existing Work Disclosure/i)).toBeInTheDocument();
    expect(screen.getByText(/Representative Input/i)).toBeInTheDocument();
    expect(screen.getByText(/Pre-Existing Base Disclosure/i)).toBeInTheDocument();

    const toggleBtn = screen.getByRole("button", { name: /Hide Details/i });
    fireEvent.click(toggleBtn);
    expect(screen.getByRole("button", { name: /Show Details/i })).toBeInTheDocument();
  });
});
