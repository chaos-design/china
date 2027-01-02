import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { toMonthIndex } from "./chronicle-time";
import { ChronicleTimeline } from "./chronicle-timeline";
import { CHRONICLE_PERIODS } from "./registry";

const MIN = toMonthIndex(-2070, 1);
const MAX = toMonthIndex(1912, 12);
/** 轨道的几何：jsdom 量不到布局，拖动按这个矩形换算比例。 */
const TRACK = { left: 100, width: 1000 };

function renderTimeline() {
  const handlers = {
    onSeek: vi.fn(),
    onScrub: vi.fn(),
    onScrubStart: vi.fn(),
    onScrubEnd: vi.fn(),
    onStep: vi.fn(),
    onTogglePlay: vi.fn(),
    onSpeedChange: vi.fn(),
  };
  render(
    <ChronicleTimeline
      periods={CHRONICLE_PERIODS}
      events={[]}
      minMonth={MIN}
      maxMonth={MAX}
      month={toMonthIndex(740, 6)}
      playing={false}
      speed={12}
      {...handlers}
    />,
  );
  return handlers;
}

const monthAtX = (x: number) => Math.round(MIN + ((x - TRACK.left) / TRACK.width) * (MAX - MIN));

describe("编年时间轴 · 整条轨道可拖动", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("按住左右滑动连续推进月份：拖动开始 / 每次 / 结束各有回调，松手后的 click 被吞掉", () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      left: TRACK.left,
      width: TRACK.width,
      right: TRACK.left + TRACK.width,
      top: 0,
      bottom: 0,
      height: 0,
      x: TRACK.left,
      y: 0,
      toJSON: () => ({}),
    } as DOMRect);
    const handlers = renderTimeline();
    const track = screen.getByLabelText("编年进度轨道（可左右拖动）");

    fireEvent.pointerDown(track, { pointerId: 7, pointerType: "mouse", button: 0, clientX: 400 });
    // 抖动不到阈值：仍按点击处理，不进入拖动态。
    fireEvent.pointerMove(track, { pointerId: 7, clientX: 402 });
    expect(handlers.onScrubStart).not.toHaveBeenCalled();
    expect(handlers.onScrub).not.toHaveBeenCalled();

    fireEvent.pointerMove(track, { pointerId: 7, clientX: 430 });
    fireEvent.pointerMove(track, { pointerId: 7, clientX: 500 });
    expect(handlers.onScrubStart).toHaveBeenCalledTimes(1);
    expect(handlers.onScrub.mock.calls.map(([value]) => value)).toEqual([
      monthAtX(430),
      monthAtX(500),
    ]);
    expect(track.classList.contains("is-scrubbing")).toBe(true);
    expect(handlers.onSeek).not.toHaveBeenCalled();

    fireEvent.pointerUp(track, { pointerId: 7, clientX: 500 });
    expect(handlers.onScrubEnd).toHaveBeenCalledTimes(1);
    expect(track.classList.contains("is-scrubbing")).toBe(false);

    // 松手后浏览器补发的 click 不能把时间轴跳回按下处。
    const era = track.querySelector<HTMLButtonElement>(".tch-era-label");
    expect(era).toBeTruthy();
    fireEvent.click(era as HTMLButtonElement);
    expect(handlers.onSeek).not.toHaveBeenCalled();

    // 不拖直接点朝代名：照常跳转。
    fireEvent.click(era as HTMLButtonElement);
    expect(handlers.onSeek).toHaveBeenCalledTimes(1);
  });

  it("拖到轨道两端被夹在编年起止之间；别的指针 / 右键不触发拖动", () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      left: TRACK.left,
      width: TRACK.width,
      right: TRACK.left + TRACK.width,
      top: 0,
      bottom: 0,
      height: 0,
      x: TRACK.left,
      y: 0,
      toJSON: () => ({}),
    } as DOMRect);
    const handlers = renderTimeline();
    const track = screen.getByLabelText("编年进度轨道（可左右拖动）");

    // 右键按下不算。
    fireEvent.pointerDown(track, { pointerId: 1, pointerType: "mouse", button: 2, clientX: 400 });
    fireEvent.pointerMove(track, { pointerId: 1, clientX: 480 });
    expect(handlers.onScrubStart).not.toHaveBeenCalled();

    fireEvent.pointerDown(track, { pointerId: 2, pointerType: "touch", clientX: 400 });
    // 另一根手指（不同 pointerId）的移动被忽略。
    fireEvent.pointerMove(track, { pointerId: 9, clientX: 480 });
    expect(handlers.onScrub).not.toHaveBeenCalled();
    fireEvent.pointerMove(track, { pointerId: 2, clientX: 5000 });
    expect(handlers.onScrub).toHaveBeenLastCalledWith(MAX);
    fireEvent.pointerMove(track, { pointerId: 2, clientX: -5000 });
    expect(handlers.onScrub).toHaveBeenLastCalledWith(MIN);
    // 系统取消（pointercancel）也按松手收尾。
    fireEvent.pointerCancel(track, { pointerId: 2, clientX: -5000 });
    expect(handlers.onScrubEnd).toHaveBeenCalledTimes(1);
  });
});
