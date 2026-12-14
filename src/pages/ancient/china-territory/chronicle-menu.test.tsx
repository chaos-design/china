import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ChronicleMenu } from "./chronicle-menu";
import { CHRONICLE_PERIODS } from "./registry";

describe("ChronicleMenu", () => {
  it("switches between chronicle and legend views", () => {
    window.localStorage.setItem("territory-chronicle-menu-open", "1");
    render(<ChronicleMenu periodIndex={0} onSelect={() => undefined} />);
    expect(screen.getByRole("navigation", { name: "历代编年" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "图例" }));
    expect(screen.queryByRole("navigation", { name: "历代编年" })).not.toBeInTheDocument();
    expect(screen.getByText(/都城 \/ 陪都/)).toBeInTheDocument();
    expect(screen.getByText(/朱色菱形刻度/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "编年" }));
    expect(screen.getByRole("navigation", { name: "历代编年" })).toBeInTheDocument();
  });

  it("expands a period with its references linking out to sources", () => {
    window.localStorage.setItem("territory-chronicle-menu-open", "1");
    render(<ChronicleMenu periodIndex={0} onSelect={() => undefined} />);
    const info = screen.getByRole("button", { name: "夏 展开详情与文献" });
    fireEvent.click(info);
    const detail = screen.getByText("参考文献 · 直达原文").parentElement!;
    const links = Array.from(detail.querySelectorAll<HTMLAnchorElement>("a"));
    expect(links.length).toBeGreaterThan(0);
    expect(
      links.every((link) => {
        const url = new URL(link.href);
        return (
          url.protocol === "https:" &&
          ["ctext.org", "zh.wikisource.org"].includes(url.hostname) &&
          !["/", "/zh", "/zhs"].includes(url.pathname)
        );
      }),
    ).toBe(true);
    expect(links.some((link) => link.textContent?.includes("史记"))).toBe(true);
  });

  it("keeps all 20 periods in the chronicle tab", () => {
    window.localStorage.setItem("territory-chronicle-menu-open", "1");
    render(<ChronicleMenu periodIndex={0} onSelect={() => undefined} />);
    expect(screen.getAllByRole("button", { name: /展开详情与文献/ })).toHaveLength(
      CHRONICLE_PERIODS.length,
    );
  });
});
