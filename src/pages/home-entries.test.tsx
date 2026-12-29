import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

// 核心入口治理的边界情形：全部条目已开放时，筹备中区块整体不出现。
vi.mock("./page-resources", () => ({
  HOME_ENTRY_ROUTES: [
    {
      description: "以编年为经的时间长河。",
      icon: "landmark",
      note: "截图按编年纵轴排列朝代浮岛。",
      path: "/history/timeline",
      screenshot: "timeline.jpg",
      status: "available",
      title: "朝代时间长河",
    },
  ],
}));

import { HomePage } from "./home";

describe("<HomePage /> 核心入口分区", () => {
  beforeEach(() => {
    window.sessionStorage.setItem("home-entrance-scroll-shown", "true");
  });

  it("没有筹备中条目时，不渲染「后续专题」区块", () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    );

    // 首屏不再有 CTA 按钮，链接断言只数轮播舞台内的卡片。
    const carousel = within(screen.getByRole("region", { name: "核心入口与后续专题" }));
    expect(carousel.getByRole("link", { name: /朝代时间长河/ })).toHaveAttribute(
      "href",
      "/history/timeline",
    );
    expect(screen.queryByText("后续专题 · 筹备中")).not.toBeInTheDocument();
  });
});
