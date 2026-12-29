import fs from "node:fs";
import path from "node:path";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FullmapLightbox } from "./fullmap-lightbox";
import { CHRONICLE_PERIODS } from "./registry";

function renderLightbox(index: number) {
  const onClose = vi.fn();
  const { unmount } = render(
    <FullmapLightbox index={index} onPrev={() => {}} onNext={() => {}} onClose={onClose} />,
  );
  return { onClose, unmount };
}

describe("FullmapLightbox", () => {
  afterEach(cleanup);

  it("shows the first period's full map with prev disabled and close focused on mount", () => {
    renderLightbox(0);
    const dialog = screen.getByRole("dialog", { name: "夏全疆域图" });
    expect(dialog.querySelector("img")?.getAttribute("src")).toBe("/territory-chronicle/xia.jpg");
    expect(dialog.querySelector("img")?.getAttribute("alt")).toBe("夏全疆域图（示意）");
    expect(dialog).toHaveTextContent(`1 / ${CHRONICLE_PERIODS.length} · 全疆域图`);
    expect(screen.getByRole("button", { name: "上一朝" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "下一朝" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "关闭全图" })).toHaveFocus();
  });

  it("steps through neighbouring dynasties and disables the arrows at the ends", () => {
    const onPrev = vi.fn();
    const onNext = vi.fn();
    const { unmount } = render(
      <FullmapLightbox index={0} onPrev={onPrev} onNext={onNext} onClose={() => {}} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "下一朝" }));
    expect(onNext).toHaveBeenCalledTimes(1);
    expect(onPrev).not.toHaveBeenCalled();
    // 首档「上一朝」禁用，点击不触发
    fireEvent.click(screen.getByRole("button", { name: "上一朝" }));
    expect(onPrev).not.toHaveBeenCalled();

    const last = CHRONICLE_PERIODS.length - 1;
    unmount();
    render(<FullmapLightbox index={last} onPrev={onPrev} onNext={onNext} onClose={() => {}} />);
    expect(screen.getByRole("button", { name: "上一朝" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "下一朝" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "上一朝" }));
    expect(onPrev).toHaveBeenCalledTimes(1);
  });

  it("closes on the close button, on Escape and on backdrop click — but not on frame click", () => {
    const { onClose, unmount } = renderLightbox(1);
    const dialog = screen.getByRole("dialog", { name: "商全疆域图" });
    // 点图框（含图片与按钮）不关闭
    fireEvent.click(dialog.querySelector(".tch-fullmap-frame")!);
    expect(onClose).not.toHaveBeenCalled();
    // 点遮罩空白处（dialog 自身）关闭
    fireEvent.click(dialog);
    expect(onClose).toHaveBeenCalledTimes(1);
    // 关闭按钮
    fireEvent.click(screen.getByRole("button", { name: "关闭全图" }));
    expect(onClose).toHaveBeenCalledTimes(2);
    // Esc 关闭
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(3);
    unmount();
  });

  it("shows a loading state until the image loads and hides it afterwards", () => {
    const { rerender } = render(
      <FullmapLightbox index={0} onPrev={() => {}} onNext={() => {}} onClose={() => {}} />,
    );
    const dialog = screen.getByRole("dialog", { name: "夏全疆域图" });
    expect(screen.getByRole("status")).toHaveTextContent("正在加载夏全疆域图");
    expect(dialog.querySelector("img")?.className).toContain("is-loading");

    fireEvent.load(dialog.querySelector("img")!);
    expect(screen.queryByRole("status")).toBeNull();
    expect(dialog.querySelector("img")?.className).not.toContain("is-loading");

    // 翻朝后重新进入加载态，直到新图加载完成
    rerender(<FullmapLightbox index={1} onPrev={() => {}} onNext={() => {}} onClose={() => {}} />);
    const nextDialog = screen.getByRole("dialog", { name: "商全疆域图" });
    expect(screen.getByRole("status")).toHaveTextContent("正在加载商全疆域图");
    fireEvent.load(nextDialog.querySelector("img")!);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("places the full-map lightbox above every other overlay layer", () => {
    const css = fs.readFileSync(
      path.join(process.cwd(), "src/pages/ancient/china-territory/territory-chronicle.css"),
      "utf8",
    );
    const match = css.match(/\.tch-fullmap-overlay\s*\{[^}]*z-index:\s*(\d+)/);
    const zIndex = Number(match?.[1]);
    const others = [...css.matchAll(/z-index:\s*(\d+)/g)].map((m) => Number(m[1]));
    expect(zIndex).toBeGreaterThan(Math.max(...others.filter((value) => value < zIndex)));
    expect(zIndex).toBeGreaterThan(9999);
  });

  it("ships a full-map file for every chronicle period under public/", () => {
    const ids = CHRONICLE_PERIODS.map((period) => period.id);
    expect(ids).toHaveLength(20);
    expect(new Set(ids).size).toBe(20);
    for (const period of CHRONICLE_PERIODS) {
      const file = path.join(process.cwd(), "public", "territory-chronicle", `${period.id}.jpg`);
      expect(fs.existsSync(file), `${period.id} -> ${period.id}.jpg`).toBe(true);
      // 压缩版仍要清晰可辨：远大于占位小图
      expect(fs.statSync(file).size).toBeGreaterThan(50 * 1024);
    }
  });
});
