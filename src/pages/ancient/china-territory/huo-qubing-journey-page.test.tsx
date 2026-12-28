import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { HUO_QUBING_STOPS } from "./huo-qubing-journey-data";
import { HuoQubingJourneyPage } from "./huo-qubing-journey-page";

/**
 * 页面测试：Leaflet 场景与旅程图层模块整体 mock（jsdom 无瓦片环境），
 * 断言 React 侧的停靠点列表 / 详情卡 / 播放推进与对场景·旅程的命令转发。
 * 地图几何与布局在真实浏览器探针验证。
 */

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  createJourney: vi.fn(),
  setPeriod: vi.fn(),
  framePeriod: vi.fn(),
  destroy: vi.fn(),
  renderUpTo: vi.fn(),
  travel: vi.fn(),
  fitAll: vi.fn(),
  clear: vi.fn(),
}));

vi.mock("./leaflet-scene", () => ({
  createTerritoryScene: mocks.create,
}));
vi.mock("./huo-qubing-journey-scene", () => ({
  createHuoQubingJourneyLayers: mocks.createJourney,
}));

function makeSceneStub() {
  return {
    setPeriod: mocks.setPeriod,
    framePeriod: mocks.framePeriod,
    destroy: mocks.destroy,
  };
}
function makeJourneyStub() {
  return {
    renderUpTo: mocks.renderUpTo,
    travel: mocks.travel,
    fitAll: mocks.fitAll,
    clear: mocks.clear,
  };
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/military/huo-qubing-journey"]}>
      <HuoQubingJourneyPage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  mocks.create.mockImplementation((_el, cb) => {
    cb?.onReady?.();
    return makeSceneStub();
  });
  mocks.createJourney.mockImplementation(() => makeJourneyStub());
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe("HuoQubingJourneyPage", () => {
  it("渲染 8 站列表与首站详情卡，并挂出场景与旅程图层", () => {
    renderPage();
    const list = screen.getByRole("navigation", { name: "停靠点列表" });
    expect(within(list).getAllByRole("button")).toHaveLength(HUO_QUBING_STOPS.length);
    // 首站卡片：摘要 / 白话 / 出处
    expect(screen.getByText(HUO_QUBING_STOPS[0].summary)).toBeTruthy();
    expect(screen.getByText(HUO_QUBING_STOPS[0].narrative)).toBeTruthy();
    expect(screen.getByText(HUO_QUBING_STOPS[0].source)).toBeTruthy();
    // 首帧：setPeriod(西汉, 首站月, false) + 旅程层首帧
    expect(mocks.create).toHaveBeenCalledTimes(1);
    expect(mocks.createJourney).toHaveBeenCalledTimes(1);
    expect(mocks.renderUpTo).toHaveBeenLastCalledWith(0);
  });

  it("点选停靠点行：卡片切到该站并转发 renderUpTo（不缩放取景）", () => {
    renderPage();
    const list = screen.getByRole("navigation", { name: "停靠点列表" });
    const qilian = HUO_QUBING_STOPS.find((s) => s.id === "qilian-121");
    expect(qilian, "数据缺祁连山站").toBeDefined();
    const index = HUO_QUBING_STOPS.indexOf(qilian!);
    // 按行序点击（站名经 RareName 拆字注拼音，不做名字包含断言）
    fireEvent.click(within(list).getAllByRole("button")[index]);
    expect(screen.getByText(qilian!.summary)).toBeTruthy();
    expect(mocks.renderUpTo).toHaveBeenLastCalledWith(index);
  });

  it("攻占领地停靠点（河西）渲染 territoryGain 标条，其余停靠点无", () => {
    renderPage();
    // 首站（上谷）无攻占领地
    expect(document.querySelector(".tchhq-stop-gain")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /河西/ }));
    const hexi = HUO_QUBING_STOPS.find((s) => s.id === "hexi-121");
    expect(hexi, "数据缺河西站").toBeDefined();
    const gain = document.querySelector(".tchhq-stop-gain");
    expect(gain, "河西停靠点应渲染攻占领地标条").not.toBeNull();
    expect(gain!.textContent).toContain(hexi!.territoryGain!);
  });

  it("前进一站：行军点沿路段滑过去；后退 / 跳站不滑", () => {
    renderPage();
    fireEvent.keyDown(document.body, { key: "ArrowRight" });
    expect(mocks.travel).toHaveBeenLastCalledWith(0, 1);
    fireEvent.keyDown(document.body, { key: "ArrowLeft" });
    expect(mocks.travel).toHaveBeenLastCalledWith(0, 1); // 后退不滑
  });

  it("键盘 → 前进一站（空格起停），按钮聚焦时键盘不切站", () => {
    renderPage();
    fireEvent.keyDown(document.body, { key: "ArrowRight" });
    expect(mocks.renderUpTo).toHaveBeenLastCalledWith(1);
    fireEvent.keyDown(document.body, { key: "ArrowLeft" });
    expect(mocks.renderUpTo).toHaveBeenLastCalledWith(0);
    // 聚焦在按钮上：键盘让给受控元素
    fireEvent.keyDown(screen.getByRole("button", { name: "播放" }), { key: "ArrowRight" });
    expect(mocks.renderUpTo).toHaveBeenLastCalledWith(0);
  });

  it("播放：5s 一站推进，末站自停", () => {
    vi.useFakeTimers();
    try {
      renderPage();
      fireEvent.click(screen.getByRole("button", { name: "播放" }));
      expect(screen.getByRole("button", { name: "暂停" })).toBeTruthy();
      // 定时器驱动的 React 更新必须包进 act()；每个 act 块只落一个 tick
      // （下一次 setTimeout 由 commit 后的 effect 排入，块外不再推进）。
      for (let i = 1; i < HUO_QUBING_STOPS.length; i += 1) {
        act(() => {
          vi.advanceTimersByTime(5000);
        });
      }
      expect(mocks.renderUpTo).toHaveBeenLastCalledWith(HUO_QUBING_STOPS.length - 1);
      // 末站：播放状态已自停
      expect(screen.getByRole("button", { name: "播放" })).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it("「复位」转发 fitAll；卸载时清旅程层并销毁场景", () => {
    const { unmount } = renderPage();
    fireEvent.click(screen.getByRole("button", { name: "复位取景" }));
    expect(mocks.fitAll).toHaveBeenCalledTimes(2); // 首帧 1 次 + 点击 1 次
    unmount();
    expect(mocks.clear).toHaveBeenCalledTimes(1);
    expect(mocks.destroy).toHaveBeenCalledTimes(1);
  });

  it("停靠点 hover：固定卡展示站名/现今位置/摘要，移出收起", () => {
    let hoverCb: ((i: number | null) => void) | undefined;
    const { container } = renderPage();
    // 捕获 createHuoQubingJourneyLayers 的 onHover 回调（第 3 参）
    const calls = mocks.createJourney.mock.calls;
    expect(calls.length, "旅程图层 stub 应已创建").toBeGreaterThan(0);
    hoverCb = calls[calls.length - 1][2] as ((i: number | null) => void) | undefined;
    expect(hoverCb, "createHuoQubingJourneyLayers 应接 onHover 回调").toBeTruthy();
    act(() => hoverCb?.(3));
    const stop = HUO_QUBING_STOPS[3];
    expect(container.querySelector(".tchhq-hover-card")).not.toBeNull();
    // 摘要是无注音纯文本（站名被 RareName 拆字注拼音，不用它做包含断言）
    expect(container.querySelector(".tchhq-hover-card")!.textContent).toContain(stop.summary);
    act(() => hoverCb?.(null));
    expect(container.querySelector(".tchhq-hover-card")).toBeNull();
  });

  it("重放：回第 1 站并起播", () => {
    renderPage();
    fireEvent.keyDown(document.body, { key: "ArrowRight" });
    expect(mocks.renderUpTo).toHaveBeenLastCalledWith(1);
    fireEvent.click(screen.getByRole("button", { name: "重放" }));
    expect(mocks.renderUpTo).toHaveBeenLastCalledWith(0);
    expect(screen.getByRole("button", { name: "暂停" })).toBeTruthy();
  });

  it("详栏可整栏收起（地图全幅），再点展开", () => {
    const { container } = renderPage();
    fireEvent.click(screen.getByRole("button", { name: "收起详情" }));
    expect(container.querySelector(".tchhq-detail")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "展开详情" }));
    expect(container.querySelector(".tchhq-detail")).not.toBeNull();
  });

  it("详情卡展示停靠点的现今对应位置", () => {
    renderPage();
    const stop = HUO_QUBING_STOPS[0];
    expect(screen.getByText(new RegExp(stop.modern!.slice(0, 4)))).toBeTruthy();
  });

  it("header 提供返回编年沙盘与文献来源入口", () => {
    renderPage();
    expect(screen.getByRole("link", { name: /编年沙盘/ })).toHaveAttribute(
      "href",
      "/territory/chronicle",
    );
    expect(screen.getByRole("link", { name: "文献来源" })).toHaveAttribute(
      "href",
      "/territory/sources",
    );
  });
});
