import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { RouteErrorBoundary } from "./route-error-boundary";

// 故意抛错的子组件：通过 prop 决定渲染时是否触发渲染期错误。
function ExplodingComponent({ boom }: { boom: boolean }) {
  if (boom) {
    throw new Error("kaboom");
  }
  return <p>all good</p>;
}

// 抛出非 Error 值（字符串）：边界只在控制台打印，UI 上不出专业错误解释。
function StringBoom(): ReactElement {
  throw "字符串错误";
}

// 抛出空字符串：同样只进控制台，UI 不区分具体 message。
function EmptyStringBoom(): ReactElement {
  throw "";
}

function renderWith(children: ReactNode, { initialEntries = ["/"] } = {}) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <Routes>
        <Route path="*" element={<RouteErrorBoundary>{children}</RouteErrorBoundary>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("<RouteErrorBoundary />", () => {
  it("passes children through untouched when nothing errors", () => {
    renderWith(<ExplodingComponent boom={false} />);
    expect(screen.getByText("all good")).toBeInTheDocument();
    expect(screen.queryByTestId("route-error-boundary")).not.toBeInTheDocument();
  });

  it("swallows a render error and shows the recoverable fallback", () => {
    renderWith(<ExplodingComponent boom={true} />);

    const alert = screen.getByTestId("route-error-boundary");
    expect(alert).toHaveAttribute("role", "alert");
    expect(alert).toHaveTextContent("页面未能完整载入");
    expect(screen.getByRole("button", { name: /重新加载/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /返回首页/ })).toBeInTheDocument();
  });

  it("never shows the raw/technical error text on screen (only logs to console)", () => {
    renderWith(<ExplodingComponent boom={true} />);
    // 边界仍降级，但专业错误解释（堆栈 / 原始信息）只进控制台，不在 UI 暴露
    expect(screen.getByTestId("route-error-boundary")).toBeInTheDocument();
    expect(screen.queryByTestId("route-error-message")).not.toBeInTheDocument();
    expect(screen.queryByText("kaboom")).not.toBeInTheDocument();
    // 可恢复操作仍然在
    expect(screen.getByRole("button", { name: /重新加载/ })).toBeInTheDocument();
  });

  it("does not coerce non-Error throw values into the UI either", () => {
    renderWith(<StringBoom />);
    // 即便抛出字符串，UI 也不展示其技术文本，只保留降级卡片
    expect(screen.getByTestId("route-error-boundary")).toBeInTheDocument();
    expect(screen.queryByText("字符串错误")).not.toBeInTheDocument();
  });

  it("omits any detail line regardless of the thrown value", () => {
    renderWith(<EmptyStringBoom />);
    // 边界仍降级（hasError 为真），但任何 message 都不渲染
    expect(screen.getByTestId("route-error-boundary")).toBeInTheDocument();
    expect(screen.queryByTestId("route-error-message")).not.toBeInTheDocument();
  });

  it("reloads the window when 重新加载 is clicked", () => {
    const reloadSpy = vi.fn();
    // 只替换 location.reload，保留其余 window 能力；jsdom 的 location 可写。
    vi.stubGlobal("location", { ...window.location, reload: reloadSpy });
    renderWith(<ExplodingComponent boom={true} />);

    fireEvent.click(screen.getByRole("button", { name: /重新加载/ }));

    expect(reloadSpy).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});
