import { render, screen } from "@testing-library/react";

import { LOADING_TITLE, setDocumentTitle } from "../lib/page-title";
import { RouteLoading } from "./route-loading";

describe("RouteLoading", () => {
  it("renders an accessible route loading state", () => {
    render(<RouteLoading />);

    expect(screen.getByRole("status", { name: "页面加载中" })).toBeInTheDocument();
    expect(screen.getByText("正在铺展卷轴")).toBeInTheDocument();
    expect(screen.getByText("Loading")).toBeInTheDocument();
  });

  it("读作「加载中」而不是停留在切路由前 / 404 的标题", () => {
    setDocumentTitle("页面未找到 · 中国古代全览");
    expect(document.title).toContain("页面未找到");

    render(<RouteLoading />);
    expect(document.title).toBe(LOADING_TITLE);
    expect(document.title).toContain("加载中");
    expect(document.title).not.toContain("页面未找到");
  });
});
