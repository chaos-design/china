import {
  act,
  cleanup,
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { periodStartMonth, toMonthIndex } from "./chronicle-time";
import { CHRONICLE_PERIODS } from "./registry";
import { TerritoryChroniclePage } from "./territory-chronicle-page";

/**
 * 页面测试：Leaflet 场景模块整体 mock（jsdom 无真实瓦片环境），
 * 断言 React 侧的目录/详情/月度时间轴/图层开关与对场景的命令转发。
 * 场景 setPeriod 签名 (period, month, animate)，播放以月为最小单位。
 */

// 覆盖率插桩下渲染更慢，放宽异步等待与单测超时，避免 CI 偶发超时
configure({ asyncUtilTimeout: 5000 });
vi.setConfig({ testTimeout: 60000 });

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  createInset: vi.fn(),
  setInsetWar: vi.fn(),
  setInsetContext: vi.fn(),
  setInsetFallback: vi.fn(),
  destroyInset: vi.fn(),
  setPeriod: vi.fn(),
  setWarState: vi.fn(),
  setLayerVisible: vi.fn(),
  setModernLabels: vi.fn(),
  flyToWar: vi.fn(),
  resetView: vi.fn(),
  framePeriod: vi.fn(),
  destroy: vi.fn(),
}));

vi.mock("./leaflet-scene", () => ({
  createTerritoryScene: mocks.create,
  createBattleInset: mocks.createInset,
}));

function makeSceneStub() {
  return {
    setPeriod: mocks.setPeriod,
    setWarState: mocks.setWarState,
    setLayerVisible: mocks.setLayerVisible,
    setModernLabels: mocks.setModernLabels,
    flyToWar: mocks.flyToWar,
    resetView: mocks.resetView,
    framePeriod: mocks.framePeriod,
    destroy: mocks.destroy,
  };
}

function renderPage() {
  return render(
    <MemoryRouter>
      <TerritoryChroniclePage />
    </MemoryRouter>,
  );
}

const firstMonth = periodStartMonth(CHRONICLE_PERIODS[0]);
const lastMonth = toMonthIndex(CHRONICLE_PERIODS[CHRONICLE_PERIODS.length - 1].endYear, 12);

beforeEach(() => {
  vi.clearAllMocks();
  window.history.replaceState({}, "", "/");
  // 目录默认收起；多数交互测试显式恢复展开状态
  window.localStorage.setItem("territory-chronicle-menu-open", "1");
  mocks.create.mockImplementation(() => makeSceneStub());
  mocks.createInset.mockImplementation(() => ({
    setWar: mocks.setInsetWar,
    setContext: mocks.setInsetContext,
    setFallback: mocks.setInsetFallback,
    destroy: mocks.destroyInset,
  }));
});

afterEach(() => {
  cleanup();
  window.history.replaceState({}, "", "/");
});

describe("TerritoryChroniclePage", () => {
  it("renders the full chronicle menu with six era groups and 20 periods", async () => {
    renderPage();
    await waitFor(() => expect(mocks.create).toHaveBeenCalled());
    expect(screen.getByRole("navigation", { name: "历代编年" })).toBeInTheDocument();
    for (const period of CHRONICLE_PERIODS) {
      const label = period.display ?? period.name;
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }
    // 时代名同时出现在目录分组与底部时间轴的 era strip
    expect(screen.getAllByText("先秦").length).toBeGreaterThan(0);
    expect(screen.getAllByText("明清").length).toBeGreaterThan(0);
    // 当前为第一期（夏）；目录查询限定在导航内（时间轴色带也有朝代名）
    const nav = screen.getByRole("navigation", { name: "历代编年" });
    expect(within(nav).getByRole("button", { name: /^夏 约/ })).toHaveAttribute(
      "aria-current",
      "true",
    );
  });

  it("sends the initial period and month to the scene without animation and syncs layers", async () => {
    renderPage();
    await waitFor(() => expect(mocks.setPeriod).toHaveBeenCalled());
    expect(mocks.setPeriod.mock.calls[0][0].id).toBe("xia");
    expect(mocks.setPeriod.mock.calls[0][1]).toBe(firstMonth);
    expect(mocks.setPeriod.mock.calls[0][2]).toBe(false);
    // 首次挂载取景，让朝代疆域完整可见：不飞镜头，且无条件对准。
    expect(mocks.framePeriod).toHaveBeenCalledWith(
      expect.objectContaining({ id: "xia" }),
      firstMonth,
      { animate: false, force: true },
    );
    expect(mocks.setLayerVisible).toHaveBeenCalledWith("territory", true);
    // 现代地名默认开启，可按需关闭。
    expect(mocks.setModernLabels).toHaveBeenCalledWith(true);
    // 年度战争层初始为空（夏期第一月无战役上线）
    expect(mocks.setWarState).toHaveBeenLastCalledWith(null, [], firstMonth);
  });

  it("switching period from the menu seeks to its start month and updates the drawer", async () => {
    renderPage();
    await waitFor(() => expect(mocks.setPeriod).toHaveBeenCalled());
    mocks.setPeriod.mockClear();
    fireEvent.click(screen.getAllByText("战国七雄")[0]);
    expect(mocks.setPeriod).toHaveBeenCalledTimes(1);
    expect(mocks.setPeriod.mock.calls[0][0].id).toBe("zhanguo");
    expect(mocks.setPeriod.mock.calls[0][1]).toBe(
      periodStartMonth(CHRONICLE_PERIODS.find((p) => p.id === "zhanguo")!),
    );
    expect(mocks.setPeriod.mock.calls[0][2]).toBe(true);
    // 挂载 + 切期各取景一次；按月推进不再取景。
    expect(mocks.framePeriod).toHaveBeenCalledTimes(2);
    expect(screen.getAllByText(/商鞅变法/).length).toBeGreaterThan(0);
  });

  it("selecting a war seeks to its start month, forwards deployment and flies to the battlefield", async () => {
    renderPage();
    await waitFor(() => expect(mocks.setPeriod).toHaveBeenCalled());
    // 默认夏期的鸣条之战（右栏列表内第一场；时间轴刻度也有同名 hover 按钮）
    const detail = screen.getByRole("complementary", { name: "当朝详情" });
    fireEvent.click(within(detail).getByRole("button", { name: /鸣条之战/ }));
    await waitFor(() =>
      expect(
        mocks.setWarState.mock.calls.some(
          (call) => (call[0] as { id: string } | null)?.id === "mingtiao",
        ),
      ).toBe(true),
    );
    // 大地图保持全局视角：选战不再自动 flyTo，细节交给小地图。
    expect(mocks.flyToWar).not.toHaveBeenCalled();
    expect(mocks.setInsetWar).toHaveBeenCalledWith(expect.objectContaining({ id: "mingtiao" }));
    expect(screen.getByRole("region", { name: /鸣条之战战场放大图/ })).toBeInTheDocument();
    expect(screen.getByText("地图已聚焦战场，再次点击取消")).toBeInTheDocument();
    expect(within(detail).getByText(/规模：/)).toBeInTheDocument();
    // 再次点击取消：战争层回到月度自动态
    fireEvent.click(within(detail).getByRole("button", { name: /鸣条之战/ }));
    await waitFor(() =>
      expect(screen.queryByText("地图已聚焦战场，再次点击取消")).not.toBeInTheDocument(),
    );
  });

  it("uses a month slider spanning the full chronicle and steps one month with buttons", async () => {
    renderPage();
    await waitFor(() => expect(mocks.setPeriod).toHaveBeenCalled());
    const slider = screen.getByRole("slider", { name: /推进时间轴/ });
    expect(slider).toHaveAttribute("min", String(firstMonth));
    expect(slider).toHaveAttribute("max", String(lastMonth));
    expect(slider).toHaveAttribute("step", "1");
    // 速度档 1 = 每次一步推进一月
    fireEvent.change(screen.getByLabelText("播放速度"), { target: { value: "1" } });

    const next = screen.getByRole("button", { name: "下一档" });
    const prev = screen.getByRole("button", { name: "上一档" });
    expect(prev).toBeDisabled();
    fireEvent.click(next);
    expect(Number((slider as HTMLInputElement).value)).toBe(firstMonth + 1);
    // 月份推进但控制图未变化时不需要重建疆域覆盖层
    expect(mocks.setPeriod).toHaveBeenCalledTimes(1);
    fireEvent.click(prev);
    expect(Number((slider as HTMLInputElement).value)).toBe(firstMonth);
    expect(prev).toBeDisabled();

    // 滑杆按月跳转，直接改变读数
    fireEvent.change(slider, { target: { value: String(firstMonth + 40) } });
    expect(Number((slider as HTMLInputElement).value)).toBe(firstMonth + 40);
  });

  it("steps the timeline by the selected speed with arrow buttons and keyboard", async () => {
    renderPage();
    await waitFor(() => expect(mocks.setPeriod).toHaveBeenCalled());
    const slider = screen.getByRole("slider", { name: /推进时间轴/ });
    fireEvent.change(screen.getByLabelText("播放速度"), { target: { value: "12" } });
    fireEvent.click(screen.getByRole("button", { name: "下一档" }));
    expect(Number((slider as HTMLInputElement).value)).toBe(firstMonth + 12);
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(Number((slider as HTMLInputElement).value)).toBe(firstMonth + 24);
    fireEvent.click(screen.getByRole("button", { name: "上一档" }));
    expect(Number((slider as HTMLInputElement).value)).toBe(firstMonth + 12);
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(Number((slider as HTMLInputElement).value)).toBe(firstMonth);
  });

  it("shows a short dynasty name for every period on the timeline", async () => {
    renderPage();
    await waitFor(() => expect(mocks.setPeriod).toHaveBeenCalled());
    const names = document.querySelectorAll(".tch-period-name");
    expect(names).toHaveLength(20);
    expect(Array.from(names).some((node) => node.textContent === "秦")).toBe(true);
    expect(Array.from(names).some((node) => node.textContent === "明")).toBe(true);
  });

  it("clicking a dynasty band on the progress track seeks to that period", async () => {
    renderPage();
    await waitFor(() => expect(mocks.setPeriod).toHaveBeenCalled());
    const zhanguo = CHRONICLE_PERIODS.find((period) => period.id === "zhanguo")!;
    const slider = screen.getByRole("slider", { name: /推进时间轴/ });
    fireEvent.click(screen.getByRole("button", { name: /跳到战国七雄/ }));
    expect(Number((slider as HTMLInputElement).value)).toBe(periodStartMonth(zhanguo));
    expect(mocks.setPeriod.mock.calls[mocks.setPeriod.mock.calls.length - 1][0].id).toBe("zhanguo");
    // 轨道下方的小圆点（事件刻度）也可点击进入对应月份
    const before = Number((slider as HTMLInputElement).value);
    fireEvent.click(screen.getByRole("button", { name: /^战役 长平之战 ·/ }));
    expect(Number((slider as HTMLInputElement).value)).not.toBe(before);
  });

  it("toggles layer chips and forwards visibility to the scene", async () => {
    renderPage();
    await waitFor(() => expect(mocks.create).toHaveBeenCalled());
    mocks.setLayerVisible.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "边防" }));
    expect(mocks.setLayerVisible).toHaveBeenCalledWith("defenses", false);
    // 默认开启：第一次点击关闭，第二次打开。
    fireEvent.click(screen.getByRole("button", { name: "现代地名" }));
    expect(mocks.setModernLabels).toHaveBeenLastCalledWith(false);
    fireEvent.click(screen.getByRole("button", { name: "现代地名" }));
    expect(mocks.setModernLabels).toHaveBeenLastCalledWith(true);
  });

  it("keyboard arrows step by the selected speed and space toggles playback", async () => {
    renderPage();
    await waitFor(() => expect(mocks.setPeriod).toHaveBeenCalled());
    const slider = screen.getByRole("slider", { name: /推进时间轴/ });
    fireEvent.change(screen.getByLabelText("播放速度"), { target: { value: "1" } });
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(Number((slider as HTMLInputElement).value)).toBe(firstMonth + 1);
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(Number((slider as HTMLInputElement).value)).toBe(firstMonth);
    fireEvent.keyDown(window, { code: "Space" });
    expect(screen.getByRole("button", { name: "暂停" })).toBeInTheDocument();
    fireEvent.keyDown(window, { code: "Space" });
    expect(screen.getByRole("button", { name: "播放" })).toBeInTheDocument();
  });

  it("auto play advances months and stops when paused", async () => {
    vi.useFakeTimers();
    try {
      renderPage();
      await vi.waitFor(() => expect(mocks.setPeriod).toHaveBeenCalled());
      fireEvent.click(screen.getByRole("button", { name: "播放" }));
      // 1× = 每年 12 月，250ms 一跳推进 3 个月；8 跳 = 24 个月 = 2 年
      for (let step = 0; step < 8; step += 1) {
        await act(async () => {
          await vi.advanceTimersByTimeAsync(250);
        });
      }
      const yearText = document.querySelector(".tch-year")?.textContent ?? "";
      expect(yearText).toMatch(/^(BC|AD) \d+-\d{2}$/);
      expect(yearText).not.toBe("BC 2070-01");
      fireEvent.click(screen.getByRole("button", { name: "暂停" }));
      expect(screen.getByRole("button", { name: "播放" })).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps the main map global when a campaign appears during playback", async () => {
    vi.useFakeTimers();
    window.history.replaceState({}, "", `/?date=${encodeURIComponent("BC 260-01")}`);
    try {
      renderPage();
      await vi.waitFor(() => expect(mocks.setPeriod).toHaveBeenCalled());
      fireEvent.click(screen.getByRole("button", { name: "播放" }));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(250);
      });
      // 战役细节在右下小地图呈现，主图不抢镜头。
      expect(mocks.setInsetWar).toHaveBeenCalledWith(expect.objectContaining({ id: "changping" }));
      expect(mocks.flyToWar).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
      window.history.replaceState({}, "", "/");
    }
  });

  it("keeps the main timeline running at the selected speed during a war simulation", async () => {
    vi.useFakeTimers();
    window.history.replaceState({}, "", `/?date=${encodeURIComponent("BC 260-01")}`);
    try {
      renderPage();
      await vi.waitFor(() => expect(mocks.setPeriod).toHaveBeenCalled());
      const slider = screen.getByRole("slider", { name: /推进时间轴/ });
      const before = Number((slider as HTMLInputElement).value);
      fireEvent.click(screen.getByRole("button", { name: "播放" }));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(250);
      });
      // 长平之年（BC 260）按 2 月/步推演，并显示「推演中」。
      expect(Number((slider as HTMLInputElement).value)).toBe(before + 2);
      expect(screen.getByText("推演中")).toBeInTheDocument();
      // 推进出战争年份后恢复用户原速度（默认 12 月/步）。
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1500);
      });
      const afterWar = Number((slider as HTMLInputElement).value);
      expect(afterWar).toBeGreaterThan(before + 2);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(250);
      });
      expect(Number((slider as HTMLInputElement).value) - afterWar).toBe(12);
    } finally {
      vi.useRealTimers();
      window.history.replaceState({}, "", "/");
    }
  });

  it("speed select changes playback rate value", async () => {
    renderPage();
    await waitFor(() => expect(mocks.create).toHaveBeenCalled());
    const select = screen.getByLabelText("播放速度");
    fireEvent.change(select, { target: { value: "6" } });
    expect((select as HTMLSelectElement).value).toBe("6");
    // 选项用数字：1 / 3 / 6 / 12（月每秒），不写文字标签
    expect(select).toHaveTextContent("1");
    expect(select).toHaveTextContent("3");
    expect(select).toHaveTextContent("6");
    expect(select).toHaveTextContent("12");
    expect(select).toHaveTextContent("24");
    expect(select).toHaveTextContent("36");
    expect(select).toHaveTextContent("48");
  });

  it("advances exactly speed months per playback tick", async () => {
    vi.useFakeTimers();
    try {
      renderPage();
      await vi.waitFor(() => expect(mocks.setPeriod).toHaveBeenCalled());
      fireEvent.change(screen.getByLabelText("播放速度"), { target: { value: "12" } });
      const slider = screen.getByRole("slider", { name: /推进时间轴/ });
      const before = Number((slider as HTMLInputElement).value);
      fireEvent.click(screen.getByRole("button", { name: "播放" }));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(250);
      });
      expect(Number((slider as HTMLInputElement).value)).toBe(before + 12);
    } finally {
      vi.useRealTimers();
    }
  });

  it("exposes the schematic-boundary caliber note and layer group semantics", async () => {
    renderPage();
    await waitFor(() => expect(mocks.create).toHaveBeenCalled());
    expect(screen.getAllByText(/示意范围/).length).toBeGreaterThan(0);
    expect(screen.getByRole("group", { name: "图层开关" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "历代编年" })).toBeInTheDocument();
    // 图例已并入编年目录；header 只保留文献来源入口。
    expect(screen.getByRole("link", { name: "文献来源" })).toHaveAttribute(
      "href",
      "/territory/sources",
    );
  });

  it("wars with phase progressions open the right-side map briefing window", async () => {
    renderPage();
    await waitFor(() => expect(mocks.setPeriod).toHaveBeenCalled());
    // 先切到战国期（秦灭六国 前230—前221 跨战国末，归此期），再点带推进阶段的秦灭六国 → 小窗出现
    fireEvent.click(screen.getAllByText("战国七雄")[0]);
    await waitFor(() =>
      expect(mocks.setPeriod.mock.calls[mocks.setPeriod.mock.calls.length - 1][0]).toEqual(
        expect.objectContaining({ id: "zhanguo" }),
      ),
    );
    const detail = screen.getByRole("complementary", { name: "当朝详情" });
    fireEvent.click(within(detail).getByRole("button", { name: /秦灭六国/ }));
    await waitFor(() =>
      expect(screen.getByRole("complementary", { name: /秦灭六国战役推进/ })).toBeInTheDocument(),
    );
    expect(screen.getAllByText(/内史腾灭韩/).length).toBeGreaterThan(0);
    const briefing = screen.getByRole("complementary", { name: /秦灭六国战役推进/ });
    expect(within(briefing).getByText(/规模/)).toBeInTheDocument();
    expect(within(briefing).getByText(/损失/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "收起战役推进" }));
    expect(screen.queryByRole("complementary", { name: /战役推进/ })).not.toBeInTheDocument();
    // 收起后仍可从地图右侧重新展开
    fireEvent.click(screen.getByRole("button", { name: "展开战役推进" }));
    expect(screen.getByRole("complementary", { name: /秦灭六国战役推进/ })).toBeInTheDocument();
  });

  it("refreshes annals and figure status as the month advances", async () => {
    renderPage();
    await waitFor(() => expect(mocks.setPeriod).toHaveBeenCalled());
    const slider = screen.getByRole("slider", { name: /推进时间轴/ });
    const detail = screen.getByRole("complementary", { name: "当朝详情" });
    const zhanguo = CHRONICLE_PERIODS.find((period) => period.id === "zhanguo")!;
    expect(within(detail).queryByText(/商鞅变法/)).not.toBeInTheDocument();
    fireEvent.change(slider, { target: { value: String(toMonthIndex(-356, 1)) } });
    const annals = within(detail).getByRole("region", { name: "编年速报" });
    expect(annals).toHaveTextContent("商鞅在秦变法");
    expect(annals).toHaveTextContent("BC 356-01");
    expect(within(detail).getByRole("region", { name: "人物动态" })).toHaveTextContent("商鞅");
    expect(screen.getByRole("region", { name: "此刻控制" })).toBeInTheDocument();
    expect(periodStartMonth(zhanguo)).toBeLessThan(toMonthIndex(-356, 1));
  });

  it("keeps Zhu Yuanzhang visible across the late-Yuan panels", async () => {
    renderPage();
    await waitFor(() => expect(mocks.setPeriod).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: /^跳到元（1280/ }));
    fireEvent.change(screen.getByRole("slider", { name: /推进时间轴/ }), {
      target: { value: String(toMonthIndex(1360, 7)) },
    });
    const detail = screen.getByRole("complementary", { name: "当朝详情" });
    // 地盘、编年速报、人物动态三处都能读到朱元璋：地图标签之外不缺人名
    expect(within(detail).getByRole("region", { name: "起义军与割据地盘演变" })).toHaveTextContent(
      "朱元璋（西吴）",
    );
    expect(within(detail).getByRole("region", { name: "编年速报" })).toHaveTextContent(
      "朱元璋（西吴）扩张",
    );
    expect(within(detail).getByRole("region", { name: "人物动态" })).toHaveTextContent("朱元璋");
    expect(within(detail).getByRole("region", { name: "朝代更替" })).toHaveTextContent("朱元璋");
  });

  it("keeps the inset focused on the current capital when no war is active", async () => {
    renderPage();
    await waitFor(() => expect(mocks.setInsetFallback).toHaveBeenCalled());
    expect(mocks.setInsetWar).toHaveBeenCalledWith(null);
    expect(screen.getByRole("region", { name: /区域放大图/ })).toBeInTheDocument();
  });

  it("shows the reigning monarch and ongoing uprising as the timeline moves", async () => {
    renderPage();
    await waitFor(() => expect(mocks.setPeriod).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: /跳到唐 · 吐蕃/ }));
    const detail = screen.getByRole("complementary", { name: "当朝详情" });
    const court = within(detail).getByRole("region", { name: "当朝统治" });
    // 唐期起始月为 618 年 1 月，高祖在位
    expect(court).toHaveTextContent("李渊");
    expect(
      screen.getByRole("slider", { name: /推进时间轴/ }).getAttribute("aria-valuetext"),
      // 称谓统一口径：汉族王朝的君主标「皇帝」，不再用庙号代替
    ).toContain("在位 李渊 · 皇帝");
    fireEvent.change(screen.getByRole("slider", { name: /推进时间轴/ }), {
      target: { value: String(toMonthIndex(758, 1)) },
    });
    const unrest = within(detail).getByRole("region", { name: "暴乱处置" });
    expect(unrest).toHaveTextContent("安史之乱");
    expect(within(detail).getByRole("region", { name: "改变历史的发明" })).toHaveTextContent(
      "雕版印刷",
    );
  });

  it("shows enriched biographies with birth year and month in the folded figure list", async () => {
    renderPage();
    await waitFor(() => expect(mocks.setPeriod).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: /跳到秦（/ }));
    const detail = screen.getByRole("complementary", { name: "当朝详情" });
    const figures = within(detail).getByRole("group", { name: "人物志" });
    expect(figures).toHaveTextContent("生：BC 259-01");
    expect(figures).toHaveTextContent("卒：BC 210-07");
    // 增补人物也进入人物志（王室 / 朝堂 / 意难平）
    expect(figures).toHaveTextContent("胡亥");
    expect(figures).toHaveTextContent("王翦");
  });

  it("restores the timeline month from the link and writes it back", async () => {
    const target = toMonthIndex(-356, 1);
    window.history.replaceState({}, "", `/?date=${encodeURIComponent("BC 356-01")}`);
    try {
      renderPage();
      await waitFor(() => expect(mocks.setPeriod).toHaveBeenCalled());
      const slider = screen.getByRole("slider", { name: /推进时间轴/ });
      expect(Number((slider as HTMLInputElement).value)).toBe(target);
      fireEvent.change(slider, { target: { value: String(target + 5) } });
      const params = new URLSearchParams(window.location.search);
      expect(params.get("date")).toBe("BC 356-06");
      expect(params.get("month")).toBeNull();
    } finally {
      window.history.replaceState({}, "", "/");
    }
  });

  it("shows staged uprising and dynastic-transition narratives on the timeline", async () => {
    renderPage();
    await waitFor(() => expect(mocks.setPeriod).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: /跳到秦（/ }));
    const slider = screen.getByRole("slider", { name: /推进时间轴/ });
    fireEvent.change(slider, { target: { value: String(toMonthIndex(-209, 7)) } });
    const detail = screen.getByRole("complementary", { name: "当朝详情" });

    // 朝代更替：起义 → 整军 → 建号 → 决战 → 代立
    const transition = within(detail).getByRole("region", { name: "朝代更替" });
    expect(transition).toHaveTextContent("秦 → 汉");
    expect(transition).toHaveTextContent("大泽乡");
    expect(transition).toHaveTextContent("整编为正规军");
    expect(transition).toHaveTextContent("当前阶段");
    // 起义条目带逐阶段进程（大泽乡起事 → 张楚建号 → 章邯反击）
    const unrest = within(detail).getByRole("region", { name: "暴乱处置" });
    expect(unrest).toHaveTextContent("张楚");
    expect(unrest).toHaveTextContent("起事");
    // 疆域阶段按时间列出，且当期阶段高亮
    const territory = within(detail).getByRole("group", { name: "疆域演变" });
    expect(territory).toHaveTextContent("南征百越");
    expect(territory).toHaveTextContent("当前");
  });

  it("lists polity, event and figure colour legends with the current period", async () => {
    renderPage();
    await waitFor(() => expect(mocks.create).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("tab", { name: "图例" }));
    const panel = screen.getByRole("tabpanel", { name: "图例说明" });
    expect(panel).toHaveTextContent("本期政权色");
    expect(panel).toHaveTextContent("夏");
    expect(panel).toHaveTextContent("事件与阶段色");
    expect(panel).toHaveTextContent("朝代更替");
    expect(panel).toHaveTextContent("人物立场色");
  });

  it("lists every ruler alive in a month, including khans and tsenpos", async () => {
    renderPage();
    await waitFor(() => expect(mocks.setPeriod).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: /跳到唐 · 吐蕃/ }));
    const slider = screen.getByRole("slider", { name: /推进时间轴/ });
    fireEvent.change(slider, { target: { value: String(toMonthIndex(630, 1)) } });
    const court = within(screen.getByRole("complementary", { name: "当朝详情" })).getByRole(
      "region",
      { name: "当朝统治" },
    );
    expect(court).toHaveTextContent("李世民");
    expect(court).toHaveTextContent("松赞干布");
    expect(court).toHaveTextContent("赞普");
    expect(court).toHaveTextContent("可汗");
    // 君主在位条与本期年表同时存在
    expect(court).toHaveTextContent("本期君主 / 大汗年表");
  });

  it("removes the offensive deployment layer once the war is over", async () => {
    renderPage();
    await waitFor(() => expect(mocks.setPeriod).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: /跳到唐 · 吐蕃/ }));
    const slider = screen.getByRole("slider", { name: /推进时间轴/ });
    // 安史之乱 763 年平定；800 年不应再挂着叛军进攻箭头。
    fireEvent.change(slider, { target: { value: String(toMonthIndex(800, 1)) } });
    await waitFor(() => {
      const last = mocks.setWarState.mock.calls[mocks.setWarState.mock.calls.length - 1];
      expect(last[0]).toBeNull();
    });
    // 已结束的战役仍以战场点保留在历史层。
    const past = mocks.setWarState.mock.calls[mocks.setWarState.mock.calls.length - 1][1] as {
      id: string;
    }[];
    expect(past.some((war) => war.id === "anshi-zhiluan")).toBe(true);
  });

  it("collapses the chronicle menu by default; explicit expand persists", async () => {
    window.localStorage.removeItem("territory-chronicle-menu-open");
    renderPage();
    await waitFor(() => expect(mocks.create).toHaveBeenCalled());
    // 首次进入朝代编年默认收起（localStorage 无 "1"），把地图让给疆域
    expect(screen.queryByRole("navigation", { name: "历代编年" })).not.toBeInTheDocument();
    // 用户显式展开才打开并持久化 "1"
    fireEvent.click(screen.getByRole("button", { name: /朝代编年/ }));
    expect(screen.getByRole("navigation", { name: "历代编年" })).toBeInTheDocument();
    expect(window.localStorage.getItem("territory-chronicle-menu-open")).toBe("1");
    // 再收起并持久化 "0"
    fireEvent.click(screen.getByRole("button", { name: "关闭朝代编年" }));
    expect(screen.queryByRole("navigation", { name: "历代编年" })).not.toBeInTheDocument();
    expect(window.localStorage.getItem("territory-chronicle-menu-open")).toBe("0");
  });

  it("collapses and restores the chronicle menu with persisted state", async () => {
    renderPage();
    await waitFor(() => expect(mocks.create).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: "关闭朝代编年" }));
    expect(screen.queryByRole("navigation", { name: "历代编年" })).not.toBeInTheDocument();
    expect(window.localStorage.getItem("territory-chronicle-menu-open")).toBe("0");
    fireEvent.click(screen.getByRole("button", { name: /朝代编年/ }));
    expect(screen.getByRole("navigation", { name: "历代编年" })).toBeInTheDocument();
    // 时代分组可单独折叠
    const nav = screen.getByRole("navigation", { name: "历代编年" });
    const era = within(nav).getByRole("button", { name: /^先秦/ });
    fireEvent.click(era);
    expect(era).toHaveAttribute("aria-expanded", "false");
  });

  it("shows the pinned dynasty header, live annals and all expanded detail blocks", async () => {
    renderPage();
    await waitFor(() => expect(mocks.setPeriod).toHaveBeenCalled());
    const header = screen.getByRole("complementary", { name: "当朝详情" }).querySelector("header");
    expect(header).not.toBeNull();
    expect(header).toHaveClass("tch-detail-head");
    expect(screen.getByRole("region", { name: "编年速报" })).toBeInTheDocument();
    // 右侧 details 全部默认展开，重点无需二次点击
    const detail = screen.getByRole("complementary", { name: "当朝详情" });
    const groups = within(detail).getAllByRole("group");
    expect(groups.length).toBeGreaterThan(3);
    for (const group of groups) {
      if (group instanceof HTMLDetailsElement) expect(group).toHaveAttribute("open");
    }
    const figures = screen.getByRole("group", { name: "人物志" });
    // 生僻字「逄」的注音现在紧跟在字后（内联 .tch-pinyin-inline），不再是末尾的「(páng)」
    const inlinePinyin = within(figures)
      .getAllByText("páng", { selector: ".tch-pinyin-inline" })
      .map((el) => el.textContent);
    expect(inlinePinyin.length).toBeGreaterThan(0);
    expect(figures).not.toHaveTextContent("(páng)");
  });

  it("右栏朝代旁的「打开大图」预览全疆域图，可翻相邻朝代，Esc 关闭", async () => {
    renderPage();
    await waitFor(() => expect(mocks.setPeriod).toHaveBeenCalled());
    // 默认月份落在首期（夏）起点：按钮预览夏朝全图
    fireEvent.click(screen.getByRole("button", { name: "打开大图" }));
    const dialog = screen.getByRole("dialog", { name: "夏全疆域图" });
    expect(dialog.querySelector("img")?.getAttribute("src")).toBe("/territory-chronicle/xia.jpg");
    expect(dialog).toHaveTextContent(`1 / ${CHRONICLE_PERIODS.length} · 全疆域图`);
    // 「下一朝」翻到商（父组件 index +1，图片换源）
    fireEvent.click(screen.getByRole("button", { name: /下一朝/ }));
    expect(dialog.querySelector("img")?.getAttribute("src")).toBe("/territory-chronicle/shang.jpg");
    // Esc 关闭灯箱
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "商全疆域图" })).not.toBeInTheDocument();
  });
});
