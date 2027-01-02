import fs from "node:fs";
import path from "node:path";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resolvePeriodAt } from "./chronicle-control";
import { ChronicleMapPanel } from "./chronicle-map-panel";
import { toMonthIndex } from "./chronicle-time";
import { getChroniclePeriod } from "./registry";

const scene = vi.hoisted(() => ({
  setPeriod: vi.fn(),
  setWarState: vi.fn(),
  setLayerVisible: vi.fn(),
  setModernLabels: vi.fn(),
  flyToWar: vi.fn(),
  resetView: vi.fn(),
  framePeriod: vi.fn(),
  destroy: vi.fn(),
}));
const inset = vi.hoisted(() => ({
  setWar: vi.fn(),
  setContext: vi.fn(),
  setFallback: vi.fn(),
  destroy: vi.fn(),
}));

vi.mock("./leaflet-scene", () => ({
  createTerritoryScene: () => scene,
  createBattleInset: () => inset,
}));

const LAYERS = {
  territory: true,
  capitals: true,
  divisions: true,
  defenses: true,
  wars: true,
  modernLabels: true,
};

function renderPanel(periodId: string, year: number, scrubbing = false) {
  const period = getChroniclePeriod(periodId);
  const month = toMonthIndex(year, 6);
  return render(
    <ChronicleMapPanel
      period={period}
      month={month}
      resolved={resolvePeriodAt(period, month)}
      activeWar={null}
      pastWars={[]}
      layers={LAYERS}
      simulatingWarId={null}
      scrubbing={scrubbing}
      onSimulationComplete={() => {}}
      onWarElementClick={() => {}}
      onPolityHover={() => {}}
      onWarOpHover={() => {}}
    />,
  );
}

describe("地图控制图例", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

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
        layers={LAYERS}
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

  it("拖动时间轴划到新朝时不立刻现算疆域几何：指针停顿后才更新，松手立刻补上", () => {
    vi.useFakeTimers();
    try {
      const view = renderPanel("tang", 740);
      expect(scene.setPeriod).toHaveBeenCalledTimes(1);
      expect(scene.framePeriod).toHaveBeenLastCalledWith(
        getChroniclePeriod("tang"),
        expect.anything(),
        {
          animate: false,
          force: true,
        },
      );
      // 松手状态下的切期是即时的。
      view.rerender(
        <ChronicleMapPanel
          period={getChroniclePeriod("sui")}
          month={toMonthIndex(600, 6)}
          resolved={resolvePeriodAt(getChroniclePeriod("sui"), toMonthIndex(600, 6))}
          activeWar={null}
          pastWars={[]}
          layers={LAYERS}
          simulatingWarId={null}
          onSimulationComplete={() => {}}
          onWarElementClick={() => {}}
          onPolityHover={() => {}}
          onWarOpHover={() => {}}
        />,
      );
      expect(scene.setPeriod).toHaveBeenCalledTimes(2);

      // 拖动中划到新朝：先不更新，指针停顿 SCRUB_SETTLE_MS 后才算。
      scene.setPeriod.mockClear();
      const scrub = (periodId: string, year: number, isScrubbing: boolean) => (
        <ChronicleMapPanel
          period={getChroniclePeriod(periodId)}
          month={toMonthIndex(year, 6)}
          resolved={resolvePeriodAt(getChroniclePeriod(periodId), toMonthIndex(year, 6))}
          activeWar={null}
          pastWars={[]}
          layers={LAYERS}
          simulatingWarId={null}
          scrubbing={isScrubbing}
          onSimulationComplete={() => {}}
          onWarElementClick={() => {}}
          onPolityHover={() => {}}
          onWarOpHover={() => {}}
        />
      );
      view.rerender(scrub("beisong", 1044, true));
      expect(scene.setPeriod).not.toHaveBeenCalled();
      act(() => {
        vi.advanceTimersByTime(60);
      });
      // 60ms 内又划过一个朝代：前一个待算的被取消，只有最后一个会算。
      view.rerender(scrub("nansong-jin", 1161, true));
      expect(scene.setPeriod).not.toHaveBeenCalled();
      act(() => {
        vi.advanceTimersByTime(200);
      });
      expect(scene.setPeriod).toHaveBeenCalledTimes(1);
      expect(scene.setPeriod).toHaveBeenLastCalledWith(
        getChroniclePeriod("nansong-jin"),
        toMonthIndex(1161, 6),
        false,
      );

      // 拖动中松手：不等停顿，立刻补上最后一处。
      scene.setPeriod.mockClear();
      view.rerender(scrub("ming", 1476, true));
      view.rerender(scrub("ming", 1476, false));
      expect(scene.setPeriod).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
