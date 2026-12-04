import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { HOME_ENTRANCE_STORAGE_KEY } from "../../lib/home-entrance-storage";
import { RootLayout } from "./root-layout";

// 入场遮罩的真实渲染（GSAP 时间轴、淡出、portal）由 home-entrance-animation.test.tsx
// 在可控计时下覆盖。布局层测试只关心门控逻辑：遮罩何时挂载、header 何时揭示、
// 7 天标记何时写入——所以这里换成带完成按钮的替身，让完成流程可以确定性触发。
vi.mock("../home-entrance-animation", () => ({
  HomeEntranceAnimation: ({ onComplete }: { onComplete?: () => void }) => (
    <button onClick={onComplete} type="button">
      完成画卷动画
    </button>
  ),
}));

function renderLayout(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <RootLayout />
    </MemoryRouter>,
  );
}

function openMenu(path = "/") {
  renderLayout(path);
  // RootLayout 是静态渲染，nav 与面板都不涉及异步，同步查询即可
  const nav = screen.getByRole("navigation");
  fireEvent.click(within(nav).getByRole("button", { name: /全览目录/ }));
  return screen.getByLabelText("全览目录");
}

afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
});

describe("<RootLayout /> menu trigger", () => {
  it("exposes a single trigger instead of one button per category", async () => {
    renderLayout("/");
    const nav = await screen.findByRole("navigation");

    // 旧版是三个分类各一个下拉按钮。现在只有一个入口，展开后所有分类并排成列。
    const triggers = within(nav).getAllByRole("button", { expanded: false });
    expect(triggers).toHaveLength(1);
    expect(triggers[0]).toHaveTextContent("全览目录");
    // 下拉是披露控件，不是菜单控件
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("keeps the menu closed until the trigger is used", async () => {
    renderLayout("/");
    await screen.findByRole("navigation");

    expect(screen.queryByLabelText("全览目录")).not.toBeInTheDocument();
  });

  it("reports its collapsed state through aria-expanded", async () => {
    renderLayout("/");
    const nav = await screen.findByRole("navigation");
    const trigger = within(nav).getByRole("button", { name: /全览目录/ });

    expect(trigger).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(trigger).toHaveAttribute("aria-controls", "site-mega-menu");
  });

  it("opens on hover after a short grace delay", async () => {
    vi.useFakeTimers();
    renderLayout("/");
    const nav = screen.getByRole("navigation");
    const trigger = within(nav).getByRole("button", { name: /全览目录/ });

    fireEvent.mouseEnter(trigger);
    // 扫过顶栏不该立刻闪面板
    expect(screen.queryByLabelText("全览目录")).not.toBeInTheDocument();
    // 定时器回调里的 setState 要在 act 里刷进 React，否则查询拿到的是旧树
    await act(async () => {
      vi.advanceTimersByTime(80);
    });
    expect(screen.getByLabelText("全览目录")).toBeInTheDocument();
  });

  it("keeps the hover-opened panel open when the trigger is then clicked", async () => {
    vi.useFakeTimers();
    renderLayout("/");
    const trigger = within(screen.getByRole("navigation")).getByRole("button", {
      name: /全览目录/,
    });

    fireEvent.mouseEnter(trigger);
    await act(async () => {
      vi.advanceTimersByTime(80);
    });
    // 悬停已展开，接着点击不能把它切换关掉
    fireEvent.click(trigger);
    expect(screen.getByLabelText("全览目录")).toBeInTheDocument();
    fireEvent.click(trigger);
    expect(screen.getByLabelText("全览目录")).toBeInTheDocument();
  });

  it("does not show a category/entry counter beside the trigger", () => {
    renderLayout("/");
    const nav = screen.getByRole("navigation");
    expect(nav.textContent).not.toMatch(/类\s*\/|篇/);
  });
});

describe("<SiteMenu /> columns and content", () => {
  it("shows all categories as columns, in editorial order", async () => {
    const panel = await openMenu();
    const titles = Array.from(panel.querySelectorAll(".mega-col")).map(
      (col) => col.querySelector(".mega-col-title")?.textContent,
    );

    expect(titles).toEqual(["编年与制度", "军事", "疆域与民族", "文化与交通", "区域与近代"]);
  });

  it("sets category titles in a different typeface from the entries, with no counters", async () => {
    const panel = await openMenu();

    for (const col of Array.from(panel.querySelectorAll(".mega-col"))) {
      const title = col.querySelector(".mega-col-title");
      expect(title).toHaveClass("font-body");
      expect(title).not.toHaveClass("font-kai");
      for (const link of Array.from(col.querySelectorAll("a"))) {
        expect(link.querySelector(".font-kai")).not.toBeNull();
      }
      // 不再显示 01 / 02 之类的条目编号
      expect(col.textContent).not.toMatch(/\d/);
    }
  });

  it("lists every destination by name only, linking to its in-site path", async () => {
    // 下拉与全屏面板不同：所有列同时可见，每条入口都在 DOM 里，一次断言完
    const panel = await openMenu("/");

    const expected: [string, RegExp][] = [
      ["/china/timeline", /朝代时间长河/],
      ["/china/policies", /朝代政策/],
      ["/china/officials", /职官制度/],
      ["/china/atlas", /疆域与民族图谱/],
      ["/china/institutions", /制度沿革/],
      ["/china/imperial-exam", /科举与仕途/],
      ["/intangible-culture-heritage", /中华非遗技艺/],
      ["/silk-road", /丝绸之路与海疆/],
      ["/taiwan", /台湾史地/],
      ["/liberation-war", /解放战争沙盘/],
    ];

    let visited = 0;
    for (const [href, name] of expected) {
      const link = within(panel).getByRole("link", { name });
      visited += 1;
      expect(link).toHaveAttribute("href", href);
      // 条目只显示名称：不带副标题，也不把站内路径渲染成文本
      expect(link.textContent).toMatch(name);
      expect(link.textContent).not.toContain(href);
      expect(link).toHaveAttribute("title", link.textContent);
    }
    expect(visited).toBe(expected.length);
  });

  it("keeps the editorial blurb of the group owning the current route", async () => {
    const panel = await openMenu("/taiwan");

    // 分组导语现在放在列标题的 title 提示里不可见，改为断言地图分区高亮
    const activeZones = Array.from(panel.querySelectorAll(".map-zone-active")).map((zone) =>
      zone.getAttribute("data-zone"),
    );
    expect(activeZones).toEqual(["islands"]);
  });

  it("falls back to the first category on a route with no category", async () => {
    const panel = await openMenu("/");

    const activeZones = Array.from(panel.querySelectorAll(".map-zone-active")).map((zone) =>
      zone.getAttribute("data-zone"),
    );
    expect(activeZones).toEqual(["north"]);
  });

  it("moves the map highlight to the hovered column", async () => {
    const panel = await openMenu("/");
    const column = screen.getByText("区域与近代").closest(".mega-col");
    expect(column).not.toBeNull();

    // 列的 hover 高亮走 wrapper 上的 mouseover 委托
    fireEvent.mouseOver(column as HTMLElement);
    await waitFor(() => {
      const activeZones = Array.from(panel.querySelectorAll(".map-zone-active")).map((zone) =>
        zone.getAttribute("data-zone"),
      );
      expect(activeZones).toEqual(["islands"]);
    });
  });
});

describe("<SiteMenu /> keyboard and dismissal", () => {
  it("closes on Escape and returns focus to the trigger", async () => {
    renderLayout("/");
    const nav = await screen.findByRole("navigation");
    const trigger = within(nav).getByRole("button", { name: /全览目录/ });
    fireEvent.click(trigger);
    await screen.findByLabelText("全览目录");

    fireEvent.keyDown(document, { key: "Escape" });

    expect(screen.queryByLabelText("全览目录")).not.toBeInTheDocument();
    expect(document.activeElement).toBe(trigger);
    // 焦点回到触发器不应把面板重新打开
    await new Promise((resolve) => setTimeout(resolve, 120));
    expect(screen.queryByLabelText("全览目录")).not.toBeInTheDocument();
  });

  it("closes when a pointer goes down outside the panel but not inside it", async () => {
    const panel = await openMenu();

    fireEvent.pointerDown(panel);
    expect(screen.getByLabelText("全览目录")).toBeInTheDocument();

    fireEvent.pointerDown(document.body);
    expect(screen.queryByLabelText("全览目录")).not.toBeInTheDocument();
  });

  it("closes when a destination is chosen", async () => {
    const panel = await openMenu("/");
    const link = within(panel).getByRole("link", { name: /丝绸之路与海疆/ });

    fireEvent.click(link);

    expect(screen.queryByLabelText("全览目录")).not.toBeInTheDocument();
  });

  it("closes shortly after the pointer leaves trigger and panel", async () => {
    vi.useFakeTimers();
    renderLayout("/");
    const trigger = within(screen.getByRole("navigation")).getByRole("button", {
      name: /全览目录/,
    });
    fireEvent.click(trigger);
    const panel = screen.getByLabelText("全览目录");
    // mouseenter/leave 不冒泡，包裹层的监听直接派发到包裹层本身
    const wrapper = panel.parentElement as HTMLElement;

    fireEvent.mouseLeave(wrapper);
    // 宽限期内回来不收起
    await act(async () => {
      vi.advanceTimersByTime(60);
    });
    fireEvent.mouseEnter(wrapper);
    await act(async () => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.getByLabelText("全览目录")).toBeInTheDocument();

    fireEvent.mouseLeave(wrapper);
    await act(async () => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.queryByLabelText("全览目录")).not.toBeInTheDocument();
  });

  it("closes when focus leaves the trigger and the panel", () => {
    const panel = openMenu();
    const link = within(panel).getByRole("link", { name: /台湾史地/ });
    link.focus();
    expect(screen.getByLabelText("全览目录")).toBeInTheDocument();

    // 焦点移出包裹区（relatedTarget 不在面板内）应收起
    fireEvent.focusOut(link);
    expect(screen.queryByLabelText("全览目录")).not.toBeInTheDocument();
  });
});

describe("<SiteMenu /> hand-drawn map", () => {
  it("renders a decorative map that is hidden from assistive tech", async () => {
    const panel = await openMenu();
    const map = panel.querySelector(".hand-drawn-map");

    expect(map).toBeInstanceOf(SVGElement);
    expect(map).toHaveAttribute("aria-hidden", "true");
    expect(map).toHaveAttribute("role", "presentation");
  });

  it("draws the landmass and both islands", async () => {
    const panel = await openMenu();
    const map = panel.querySelector(".hand-drawn-map") as SVGElement;

    // 洇墨层和正式描边共用 map-land 类，断言要排除掉，否则会数成四条
    const outlines = Array.from(map.querySelectorAll(".map-land:not(.map-land-bleed)")).map(
      (node) => node.getAttribute("d"),
    );
    // 大陆 + 台湾 + 海南
    expect(outlines.filter(Boolean)).toHaveLength(3);
    for (const d of outlines) {
      expect(d?.startsWith("M ")).toBe(true);
      expect(d?.endsWith("Z")).toBe(true);
    }
  });

  it("gives every region its own set of marks", async () => {
    const panel = await openMenu();
    const map = panel.querySelector(".hand-drawn-map") as SVGElement;
    const zones = Array.from(map.querySelectorAll(".map-zone"));

    expect(zones.map((zone) => zone.getAttribute("data-zone"))).toEqual([
      "north",
      "culture",
      "islands",
    ]);
    for (const zone of zones) {
      expect(zone.querySelectorAll("path").length).toBeGreaterThan(4);
    }
  });

  it("uses the brush filter that gives the strokes their ink edge", async () => {
    const panel = await openMenu();
    const map = panel.querySelector(".hand-drawn-map") as SVGElement;

    expect(map.querySelector("#map-brush feTurbulence")).toBeInTheDocument();
    expect(map.querySelector("#map-brush feDisplacementMap")).toBeInTheDocument();
    expect(map.querySelector("g[filter='url(#map-brush)']")).toBeInTheDocument();
  });

  it("keeps the map strip out of the way of pointer interaction", async () => {
    const panel = await openMenu();
    const strip = panel.querySelector(".mega-map");
    expect(strip).not.toBeNull();
    expect(strip?.className).toContain("pointer-events-none");
  });
});

describe("<RootLayout /> home entrance gate", () => {
  it("mounts the overlay and hides the header on a first visit", () => {
    renderLayout("/");

    // 遮罩由布局层随首帧渲染：懒加载的首页正文永远排在动画之后
    expect(screen.getByRole("button", { name: "完成画卷动画" })).toBeInTheDocument();
    const header = document.querySelector("header");
    expect(header).toHaveClass("invisible", "opacity-0", "pointer-events-none");
  });

  it("shows the header immediately when the entrance was shown within 7 days", () => {
    localStorage.setItem(HOME_ENTRANCE_STORAGE_KEY, String(Date.now()));
    renderLayout("/");

    expect(screen.queryByRole("button", { name: "完成画卷动画" })).not.toBeInTheDocument();
    const header = document.querySelector("header");
    expect(header).not.toHaveClass("invisible");
    expect(header).toHaveClass("opacity-100");
  });

  it("does not mount the overlay or hide the header on content routes", () => {
    renderLayout("/china/policies");

    expect(screen.queryByRole("button", { name: "完成画卷动画" })).not.toBeInTheDocument();
    expect(document.querySelector("header")).not.toHaveClass("invisible");
  });

  it("reveals the header and unmounts the overlay once the entrance completes", () => {
    renderLayout("/");

    const header = document.querySelector("header");
    expect(header).toHaveClass("invisible");

    fireEvent.click(screen.getByRole("button", { name: "完成画卷动画" }));

    expect(screen.queryByRole("button", { name: "完成画卷动画" })).not.toBeInTheDocument();
    expect(header).not.toHaveClass("invisible");
    expect(header).toHaveClass("opacity-100");
  });

  it("does not replay the entrance when returning home after leaving mid-animation", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route element={<RootLayout />}>
            <Route
              index
              element={
                <>
                  <Link to="/china/timeline">去时间页</Link>
                  <div>首页正文</div>
                </>
              }
            />
            <Route path="/china/timeline" element={<div>时间页正文</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    // 动画进行中离开首页：header 揭示、遮罩卸载
    fireEvent.click(screen.getByText("去时间页"));
    expect(screen.getByText("时间页正文")).toBeInTheDocument();
    expect(document.querySelector("header")).not.toHaveClass("invisible");
    expect(screen.queryByRole("button", { name: "完成画卷动画" })).not.toBeInTheDocument();

    // 返回首页不再重播——开始播放时已写入 7 天标记
    fireEvent.click(
      within(screen.getByRole("navigation")).getByRole("link", { name: /中国古代全览/ }),
    );
    expect(screen.getByText("首页正文")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "完成画卷动画" })).not.toBeInTheDocument();
    expect(document.querySelector("header")).not.toHaveClass("invisible");
  });
});

describe("<RootLayout /> footer（吸底 + llm.txt 入口）", () => {
  it("renders the home footer outside the scroll container, pinned to the viewport bottom", () => {
    renderLayout("/");
    const footer = screen.getByRole("contentinfo");
    // 吸底的前提是结构上的：footer 必须是根 flex 列的最后一个子（shrink-0），
    // 而不是 <main> 滚动容器里的普通块——后者在内容不足一屏时会浮在视口中部。
    expect(footer.closest("main")).toBeNull();
    expect(footer).toHaveClass("shrink-0");
  });

  it("gives the footer an llm.txt entry pointing at the site root", () => {
    renderLayout("/");
    const footer = screen.getByRole("contentinfo");
    const link = within(footer).getByRole("link", { name: /llm\.txt/ });
    expect(link).toHaveAttribute("href", "/llm.txt");
  });
});
