import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createSunziDiorama } from "./diorama-scene";
import { SunziPage } from "./sunzi-page";

// 3D 渲染层在 jsdom 里无法真正建 WebGL renderer：统一 mock 成可控 handle，
// 用 onFirstFrame 回调模拟「首帧画完」，从而覆盖加载占位 → 3D 的完整时序。
vi.mock("./diorama-scene", () => ({
  createSunziDiorama: vi.fn(() => ({ update: vi.fn(), dispose: vi.fn() })),
}));

/** useSearchParams 需要 Router 上下文：统一包一层 MemoryRouter。 */
function renderPage(entry = "/military/sunzi-bingfa") {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <SunziPage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  // 每例重置目录展开状态，避免 localStorage 跨例泄漏。
  localStorage.removeItem("sunzi-menu-open");
});

function boardLabel() {
  return screen.getByTestId("sunzi-board").getAttribute("aria-label") ?? "";
}

function sceneStyle() {
  return screen.getByTestId("sunzi-board").querySelector(".sunzi-board__scene") as HTMLElement;
}

afterEach(() => {
  vi.useRealTimers();
});

describe("SunziPage 三十六计沙盘", () => {
  it("四周布局齐备，默认打开围魏救赵的机理沙盘", () => {
    renderPage();

    expect(screen.getByTestId("sunzi-header")).toBeInTheDocument();
    expect(screen.getByTestId("sunzi-left")).toBeInTheDocument();
    expect(screen.getByTestId("sunzi-center")).toBeInTheDocument();
    expect(screen.getByTestId("sunzi-right")).toBeInTheDocument();
    expect(screen.getByTestId("sunzi-bottom")).toBeInTheDocument();

    const left = screen.getByRole("navigation", { name: "三十六计目录" });
    expect(within(left).getAllByRole("button")).toHaveLength(39);

    const detail = screen.getByTestId("sunzi-stratagem-detail");
    expect(detail).toHaveTextContent("围魏救赵");
    expect(detail).toHaveTextContent("共敌不如分敌，敌阳不如敌阴");
    expect(detail).toHaveTextContent("攻其必救");
    expect(boardLabel()).toContain("围魏救赵");
    expect(boardLabel()).toContain("布势");
  });

  it("底部播放区按「目录 · 标题 · 上一计 / 下一计」排列，目录不带箭头", () => {
    renderPage();
    const header = screen.getByTestId("sunzi-header");
    const bottom = screen.getByTestId("sunzi-bottom");
    const left = screen.getByTestId("sunzi-left");
    const toggle = screen.getByTestId("sunzi-menu-toggle");
    const meta = bottom.querySelector(".sunzi-bottom__meta") as HTMLElement;
    const prev = within(bottom).getByRole("button", { name: "上一计" });

    // header 常驻；目录只显示文字，排在标题与上一计 / 下一计之前。
    expect(header).toHaveTextContent("孙子兵法沙盘");
    expect(bottom).toContainElement(toggle);
    expect(toggle.querySelector("svg")).toBeNull();
    expect(toggle.compareDocumentPosition(meta) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(meta.compareDocumentPosition(prev) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(left).toHaveAttribute("data-open", "true");

    // 点收起：目录收起成底部那个文字按钮。
    fireEvent.click(toggle);
    expect(left).toHaveAttribute("data-open", "false");
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    // 再点展开：目录恢复。
    fireEvent.click(toggle);
    expect(left).toHaveAttribute("data-open", "true");
    expect(toggle).toHaveAttribute("aria-expanded", "true");
  });

  it("底部可快速切换上一计 / 下一计，切完从第一幕重播", () => {
    renderPage();
    const bottom = screen.getByTestId("sunzi-bottom");
    const header = screen.getByTestId("sunzi-header");
    // 默认第 2 计「围魏救赵」（计名在页面 header）。
    expect(header).toHaveTextContent("围魏救赵");

    fireEvent.click(within(bottom).getByRole("button", { name: "下一计" }));
    expect(header).toHaveTextContent("第 3 计");
    fireEvent.click(within(bottom).getByRole("button", { name: "下一计" }));
    expect(header).toHaveTextContent("第 4 计");

    // 上一计回到第 3 计。
    fireEvent.click(within(bottom).getByRole("button", { name: "上一计" }));
    expect(header).toHaveTextContent("第 3 计");
  });

  it("URL ?ji=N 直接定位到某计预览", () => {
    // 第 24 计「假道伐虢」。
    renderPage("/military/sunzi-bingfa?ji=24");
    const header = screen.getByTestId("sunzi-header");
    expect(header).toHaveTextContent("第 24 计");
    expect(header).toHaveTextContent("假道伐虢");
  });

  it("目录展开状态保存到 localStorage，重新进入沿用", () => {
    const first = renderPage();
    const toggle = screen.getByTestId("sunzi-menu-toggle");

    // 收起目录：状态写进 localStorage。
    fireEvent.click(toggle);
    expect(localStorage.getItem("sunzi-menu-open")).toBe("false");

    // 卸载后重新进入：沿用「收起」状态。
    first.unmount();
    renderPage();
    expect(screen.getByTestId("sunzi-left")).toHaveAttribute("data-open", "false");
  });

  it("切换计谋会换沙盘、回到第一幕并更新详解", () => {
    renderPage();
    const left = screen.getByRole("navigation", { name: "三十六计目录" });
    const bottom = screen.getByTestId("sunzi-bottom");

    expect(document.title).toContain("第2计 围魏救赵");
    expect(document.title).toContain("布势");

    fireEvent.click(within(bottom).getByRole("button", { name: "下一步" }));
    expect(boardLabel()).toContain("示形");
    expect(document.title).toContain("示形");

    fireEvent.click(within(left).getByRole("button", { name: "36. 走为上计" }));
    expect(boardLabel()).toContain("走为上计");
    expect(boardLabel()).toContain("布势");
    expect(screen.getByTestId("sunzi-stratagem-detail")).toHaveTextContent("全师避敌");
    expect(screen.getByTestId("sunzi-stratagem-detail")).toHaveTextContent("全师而退");
  });

  it("史籍三役仍是真实战史沙盘，并能由计谋跳回对应一幕", () => {
    renderPage();
    const detail = screen.getByTestId("sunzi-stratagem-detail");
    fireEvent.click(within(detail).getByRole("button", { name: "看对应战役的史籍沙盘" }));

    expect(boardLabel()).toContain("桂陵之战");
    expect(boardLabel()).toContain("直趋大梁");
    expect(screen.getByTestId("sunzi-explain")).toHaveTextContent("《史记·孙子吴起列传》");

    const battles = screen.getByRole("navigation", { name: "战役选择" });
    fireEvent.click(within(battles).getByRole("button", { name: "柏举之战" }));
    expect(boardLabel()).toContain("柏举之战");
    expect(screen.getByTestId("sunzi-explain")).toHaveTextContent("《左传·定公四年》");
  });

  it("底部操作可逐幕推进，播放到末幕自动停止", () => {
    vi.useFakeTimers();
    renderPage();
    const bottom = screen.getByTestId("sunzi-bottom");
    const previous = within(bottom).getByRole("button", { name: "上一步" });
    const next = within(bottom).getByRole("button", { name: "下一步" });

    expect(previous).toBeDisabled();
    fireEvent.click(next);
    expect(boardLabel()).toContain("示形");
    expect(previous).toBeEnabled();

    fireEvent.click(within(bottom).getByRole("button", { name: "播放" }));
    act(() => vi.advanceTimersByTime(2600));
    expect(boardLabel()).toContain("决胜");
    act(() => vi.advanceTimersByTime(2600));
    expect(boardLabel()).toContain("收局");
    expect(within(bottom).getByRole("button", { name: "播放" })).toBeInTheDocument();
    expect(next).toBeDisabled();
  });

  it("播放速度可调，进度条跟随当前幕次", () => {
    vi.useFakeTimers();
    renderPage();
    const bottom = screen.getByTestId("sunzi-bottom");
    const progress = within(bottom).getByRole("progressbar");

    expect(progress).toHaveAttribute("aria-valuenow", "1");
    fireEvent.click(within(bottom).getByRole("button", { name: "播放速度 2 倍" }));
    expect(within(bottom).getByRole("button", { name: "播放速度 2 倍" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    fireEvent.click(within(bottom).getByRole("button", { name: "播放" }));
    act(() => vi.advanceTimersByTime(1300));
    expect(progress).toHaveAttribute("aria-valuenow", "2");
    act(() => vi.advanceTimersByTime(1300));
    expect(progress).toHaveAttribute("aria-valuenow", "3");

    fireEvent.click(within(bottom).getByRole("button", { name: "上一步" }));
    expect(progress).toHaveAttribute("aria-valuenow", "2");
  });

  it("阵营图例常驻，本幕机动判读只在有数据时展示", () => {
    renderPage();
    const board = screen.getByTestId("sunzi-board");
    const header = screen.getByTestId("sunzi-header");
    const bottom = screen.getByTestId("sunzi-bottom");

    // 两方阵营图例常驻 header（一行铺开）。
    expect(header.querySelectorAll(".sunzi-board__force[data-side]")).toHaveLength(2);
    // 第 1 幕（布势）尚无进攻箭：本幕机动判读不渲染，避免空卡。
    expect(board.querySelector('[data-testid="sunzi-board-readout"]')).toBeNull();

    // 切到第 2 幕（示形）后出现进攻箭，本幕机动判读随之出现并随幕次更新。
    fireEvent.click(within(bottom).getByRole("button", { name: "下一步" }));
    const readout = within(board).getByTestId("sunzi-board-readout");
    expect(readout).toHaveTextContent("本幕机动判读");
    expect(readout.textContent).toMatch(/推进|迂回|佯动|追击/);
  });

  it("中央沙盘默认 150%，支持按钮与滚轮缩放，并有边界与复位", () => {
    renderPage();
    const bottom = screen.getByTestId("sunzi-bottom");
    const enlarge = within(bottom).getByRole("button", { name: "放大沙盘" });
    const shrink = within(bottom).getByRole("button", { name: "缩小沙盘" });

    expect(sceneStyle().style.getPropertyValue("--sunzi-zoom")).toBe("1.5");
    expect(bottom).toHaveTextContent("150%");
    fireEvent.click(enlarge);
    expect(sceneStyle().style.getPropertyValue("--sunzi-zoom")).toBe("1.6");
    expect(bottom).toHaveTextContent("160%");

    fireEvent.wheel(screen.getByTestId("sunzi-center"), { deltaY: -100 });
    expect(sceneStyle().style.getPropertyValue("--sunzi-zoom")).toBe("1.7");

    for (let index = 0; index < 12; index += 1) fireEvent.click(enlarge);
    expect(sceneStyle().style.getPropertyValue("--sunzi-zoom")).toBe("2.2");
    expect(enlarge).toBeDisabled();

    for (let index = 0; index < 30; index += 1) fireEvent.click(shrink);
    expect(sceneStyle().style.getPropertyValue("--sunzi-zoom")).toBe("0.7");
    expect(shrink).toBeDisabled();

    fireEvent.click(within(bottom).getByRole("button", { name: "复位" }));
    expect(sceneStyle().style.getPropertyValue("--sunzi-zoom")).toBe("1.5");
  });

  it("无 WebGL 时直接显示 SVG 平面底图，不出现「沙盘生成中」占位", () => {
    renderPage();
    const board = screen.getByTestId("sunzi-board");
    // jsdom 无 WebGL → three=false：加载占位不渲染，SVG 场景可见（不隐藏）。
    expect(board.querySelector(".sunzi-board__loading")).toBeNull();
    expect(sceneStyle().classList.contains("sunzi-board__scene--hidden")).toBe(false);
    expect(board).toHaveAttribute("data-three", "false");
  });

  it("WebGL 可用时：3D 首帧画完前先出干净占位，不闪被放大的错乱 2D 底图", () => {
    // 模拟「有 WebGL」：让 canvas.getContext('webgl2') 返回真值、WebGLRenderingContext 存在。
    const glStub = {};
    const origCreate = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tag: string, ...rest) => {
      const el = origCreate(tag, ...rest);
      if (el instanceof HTMLCanvasElement) {
        (el as { getContext: unknown }).getContext = () => glStub;
      }
      return el;
    });
    Object.defineProperty(window, "WebGLRenderingContext", { value: class {}, configurable: true });
    vi.mocked(createSunziDiorama).mockClear();

    try {
      renderPage();
      const board = screen.getByTestId("sunzi-board");

      // 首帧之前：干净占位出现（条件 three && !ready），错乱的 2D SVG 场景被隐藏。
      const loading = board.querySelector(".sunzi-board__loading");
      expect(loading).not.toBeNull();
      expect(loading).toHaveTextContent("沙盘生成中");
      expect(sceneStyle().classList.contains("sunzi-board__scene--hidden")).toBe(true);

      // 首帧真正画完 → 回调 onFirstFrame → 占位撤掉、3D 场景接管（仍隐藏 2D）。
      const opts = vi.mocked(createSunziDiorama).mock.calls[0]?.[1];
      expect(opts?.onFirstFrame).toBeTypeOf("function");
      act(() => opts?.onFirstFrame?.());
      expect(board.querySelector(".sunzi-board__loading")).toBeNull();
      expect(sceneStyle().classList.contains("sunzi-board__scene--hidden")).toBe(true);
    } finally {
      vi.restoreAllMocks();
      delete (window as unknown as { WebGLRenderingContext?: unknown }).WebGLRenderingContext;
    }
  });

  it("部队以令箭表示并按军种加注，视角可切换", () => {
    renderPage();
    const board = screen.getByTestId("sunzi-board");
    const bottom = screen.getByTestId("sunzi-bottom");

    expect(board).toHaveAttribute("role", "img");
    expect(board.querySelector('[data-kind="army-arrow"][data-branch="chariot"]')).toBeTruthy();
    expect(board.querySelector('[data-kind="army-arrow"][data-branch="infantry"]')).toBeTruthy();

    fireEvent.click(within(bottom).getByRole("button", { name: "俯视" }));
    expect(board).toHaveAttribute("data-view", "top");
    fireEvent.click(within(bottom).getByRole("button", { name: "沙盘" }));
    expect(board).toHaveAttribute("data-view", "sand");
  });

  it("横幅标出当前幕次与手名，行军部队可随幕移动", () => {
    renderPage();
    const board = screen.getByTestId("sunzi-board");
    const bottom = screen.getByTestId("sunzi-bottom");

    // 横幅读作「第 N 幕 · 共 M 幕」+ 当前手名，让读者跟着动画学计。
    const banner = screen.getByTestId("sunzi-board-phase");
    expect(banner).toHaveTextContent("第 1 幕 · 共 4 幕");
    expect(banner).toHaveTextContent("布势");
    expect(banner).toHaveTextContent("围魏救赵");

    // 部队用 data-kind=army-arrow 的军牌表示；行军部队（奇兵 a2）位置随幕变化。
    const mover = () => board.querySelector<SVGGElement>('[data-unit="a2"]');
    const before = mover()!.style.transform;
    fireEvent.click(within(bottom).getByRole("button", { name: "下一步" }));
    const after = mover()!.style.transform;
    expect(before).toContain("translate");
    expect(after).not.toBe(before);
    // 四支部队跨幕常驻：换幕只移动、不减少，兵力部署不会先隐藏再出现。
    expect(board.querySelectorAll('[data-kind="army-arrow"]')).toHaveLength(4);
    fireEvent.click(within(bottom).getByRole("button", { name: "下一步" }));
    expect(board.querySelectorAll('[data-kind="army-arrow"]')).toHaveLength(4);
  });

  it("计谋详解以完整推演链呈现，环环相扣而非碎片", () => {
    renderPage();
    const chain = screen.getByTestId("sunzi-deduction-chain");
    const nodes = chain.querySelectorAll(".sunzi-chain__node");

    // 四幕全部串成一条链，不拆成孤立的「机理 / 结果」两段。
    expect(nodes).toHaveLength(4);
    // 环节带因果连接词与关键节点标注，读者能看清先后与因果。
    expect(chain.textContent).toMatch(/因而|进而|最终/);
    expect(chain.textContent).toContain("起点态势");
    expect(chain.textContent).toContain("终点结果");

    // 当前环随播放推进；点击某环即跳回对应幕（手动定位）。
    const current = chain.querySelector('[data-current="true"] .sunzi-chain__node');
    expect(current).toBeTruthy();
    fireEvent.click(nodes[2]);
    expect(chain.querySelector(".sunzi-progress, [data-current='true']")).toBeTruthy();
    expect(screen.getByTestId("sunzi-bottom").textContent).toMatch(/第 3 幕/);
  });

  it("行动箭按起点到当前幕累计呈现，前序部署不随换幕消失", () => {
    renderPage();
    const board = screen.getByTestId("sunzi-board");
    const bottom = screen.getByTestId("sunzi-bottom");

    // 第 1 幕（布势）无机动：没有历史箭，也没有当前箭。
    expect(board.querySelectorAll(".sunzi-arrow")).toHaveLength(0);

    // 第 2 幕（示形）出现 1 条当前箭；历史仍为 0。
    fireEvent.click(within(bottom).getByRole("button", { name: "下一步" }));
    expect(board.querySelectorAll(".sunzi-arrow--history")).toHaveLength(0);
    expect(board.querySelectorAll(".sunzi-arrow:not(.sunzi-arrow--history)")).toHaveLength(1);

    // 第 3 幕（决胜）出现 2 条当前箭，且前序示形的 1 条降级为历史箭（仍留在图上）。
    fireEvent.click(within(bottom).getByRole("button", { name: "下一步" }));
    expect(board.querySelectorAll(".sunzi-arrow--history")).toHaveLength(1);
    expect(board.querySelectorAll(".sunzi-arrow:not(.sunzi-arrow--history)")).toHaveLength(2);
  });

  it("生僻字在字后直接补拼音（不重复该字）", () => {
    renderPage();
    const left = screen.getByRole("navigation", { name: "三十六计目录" });

    // 第 24 计「假道伐虢」含生僻字「虢」，点开应在字后附拼音 guó。
    fireEvent.click(within(left).getByRole("button", { name: /24\. 假道伐虢/ }));
    // 计名已上移到页面 header：header 里的「假道伐虢」字后附拼音 guó。
    const header = screen.getByTestId("sunzi-header");
    const py = header.querySelector(".sunzi-py");
    expect(py).toBeTruthy();
    expect(py?.textContent).toBe("guó");
    // 注音紧跟在「虢」后：DOM 里是 虢 + <i class=sunzi-py>guó</i>，不重复写一个「虢」。
    expect(header.textContent).toContain("假道伐虢guó");
  });

  it("右侧给出军阵部署，累计展示双方兵力（兵种 + 落点）", () => {
    renderPage();
    const deploy = screen.getByTestId("sunzi-deployment");
    // 第 2 计「围魏救赵」第 1 幕：我军 / 敌军各列出部队兵种。
    expect(deploy).toHaveTextContent("军阵部署");
    expect(deploy).toHaveTextContent("我军");
    expect(deploy).toHaveTextContent("敌军");
    // 兵种标签可见（骑兵 / 车兵 / 弩手 / 步卒 / 水师 之一）。
    expect(deploy.textContent).toMatch(/（(骑兵|车兵|弩手|步卒|水师)）/);
  });

  it("右侧给出有正史出处的案例，并说明史籍三役与三十六计的关系", () => {
    renderPage();
    const left = screen.getByRole("navigation", { name: "三十六计目录" });

    const caseBlock = screen.getByTestId("sunzi-historical-case");
    expect(caseBlock).toHaveTextContent("桂陵之战");
    expect(caseBlock).toHaveTextContent("《史记·孙子吴起列传》");
    expect(within(caseBlock).getByRole("link", { name: "《史记·孙子吴起列传》" })).toHaveAttribute(
      "href",
      expect.stringContaining("https://"),
    );

    fireEvent.click(within(left).getByRole("button", { name: /24\. 假道伐虢/ }));
    expect(screen.getByTestId("sunzi-historical-case")).toHaveTextContent("晋假道于虞以伐虢");
    expect(screen.getByTestId("sunzi-historical-case")).toHaveTextContent("《左传·僖公五年》");

    fireEvent.click(within(left).getByRole("button", { name: "柏举之战" }));
    expect(screen.getByTestId("sunzi-scope-note")).toHaveTextContent(
      "柏举之战早于《三十六计》成书",
    );
  });

  it("悬停沙盘会停止自动播放", () => {
    vi.useFakeTimers();
    renderPage();
    const bottom = screen.getByTestId("sunzi-bottom");

    fireEvent.click(within(bottom).getByRole("button", { name: "播放" }));
    act(() => vi.advanceTimersByTime(2600));
    expect(boardLabel()).toContain("示形");

    fireEvent.mouseEnter(screen.getByTestId("sunzi-center"));
    expect(within(bottom).getByRole("button", { name: "播放" })).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(5200));
    expect(boardLabel()).toContain("示形");
  });
});
