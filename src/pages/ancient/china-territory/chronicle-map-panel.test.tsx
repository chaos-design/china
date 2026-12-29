import fs from "node:fs";
import path from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resolvePeriodAt } from "./chronicle-control";
import { ChronicleMapPanel } from "./chronicle-map-panel";
import { toMonthIndex } from "./chronicle-time";
import { getChroniclePeriod } from "./registry";

vi.mock("./leaflet-scene", () => ({
  createTerritoryScene: () => ({
    setPeriod: vi.fn(),
    setWarState: vi.fn(),
    setLayerVisible: vi.fn(),
    setModernLabels: vi.fn(),
    flyToWar: vi.fn(),
    resetView: vi.fn(),
    framePeriod: vi.fn(),
    destroy: vi.fn(),
  }),
  createBattleInset: () => ({
    setWar: vi.fn(),
    setContext: vi.fn(),
    setFallback: vi.fn(),
    destroy: vi.fn(),
  }),
}));

describe("地图控制图例", () => {
  afterEach(cleanup);

  it("折叠态只显示前 3 个主要政权并以 +N 收拢其余，展开态给出全部", () => {
    const period = getChroniclePeriod("zhanguo");
    const month = toMonthIndex(-346, 6);
    const resolved = resolvePeriodAt(period, month);
    const { container } = render(
      <ChronicleMapPanel
        period={period}
        month={month}
        resolved={resolved}
        activeWar={null}
        pastWars={[]}
        layers={{
          territory: true,
          capitals: true,
          divisions: true,
          defenses: true,
          wars: true,
          modernLabels: true,
        }}
        simulatingWarId={null}
        onSimulationComplete={() => {}}
        onWarElementClick={() => {}}
        onPolityHover={() => {}}
        onWarOpHover={() => {}}
      />,
    );
    const legend = screen.getByLabelText("疆域图例");
    const chips = legend.querySelectorAll(".tch-control-names > .tch-control-chip");
    expect(chips.length).toBe(resolved.activePolities.length);
    expect(chips.length).toBeGreaterThan(3);
    expect(legend.querySelector(".tch-control-more")?.textContent).toBe(
      `+${resolved.activePolities.length - 3}`,
    );
    expect(container.querySelector(".tch-map-legend:not([open])")).toBeTruthy();
    const css = fs.readFileSync(
      path.join(process.cwd(), "src/pages/ancient/china-territory/territory-chronicle.css"),
      "utf8",
    );
    expect(css).toContain(
      ".tch-map-legend:not([open]) .tch-control-names > .tch-control-chip:nth-child(n + 4)",
    );
  });
});
