import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { SiteMenu } from "./site-menu";

function openMenu() {
  render(
    <MemoryRouter>
      <SiteMenu activeRouteGroupId={undefined} />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: /全览目录/ }));
  return screen.getByLabelText("全览目录");
}

describe("<SiteMenu /> 维度化筛选", () => {
  it("默认「全部」展示所有列与既有菜单项", () => {
    const panel = openMenu();

    expect(within(panel).getByRole("tab", { name: "全部" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(panel.querySelectorAll(".mega-col")).toHaveLength(5);
    expect(within(panel).getByRole("link", { name: /朝代时间长河/ })).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: /中华非遗技艺/ })).toBeInTheDocument();
    // 职官总目与两个视图条目并列进菜单，与首页轮播口径一致
    expect(within(panel).getByRole("link", { name: /职官制度/ })).toHaveAttribute(
      "href",
      "/history/officials",
    );
    expect(within(panel).getByRole("link", { name: /职官图谱/ })).toHaveAttribute(
      "href",
      "/history/officials/structure",
    );
    expect(within(panel).getByRole("link", { name: /品级对照/ })).toHaveAttribute(
      "href",
      "/history/officials/grades",
    );
    // 四大发明资源页补齐菜单叶子，与首页轮播口径一致
    expect(within(panel).getByRole("link", { name: /四大发明/ })).toHaveAttribute(
      "href",
      "/culture/four-great-inventions",
    );
  });

  it("军事维度只留下归属军事的列与条目", () => {
    const panel = openMenu();

    fireEvent.click(within(panel).getByRole("tab", { name: "军事" }));

    expect(panel.querySelectorAll(".mega-col")).toHaveLength(5);
    expect(within(panel).getByRole("link", { name: /解放战争沙盘/ })).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: /四渡赤水交互沙盘/ })).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: /朝代政策/ })).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: /郑和下西洋/ })).toBeInTheDocument();
    expect(within(panel).queryByRole("link", { name: /中华非遗技艺/ })).not.toBeInTheDocument();
    expect(within(panel).queryByRole("link", { name: /科举与仕途/ })).not.toBeInTheDocument();
  });

  it("非物质文化遗产维度只留下非遗入口，地图高亮同步收敛", () => {
    const panel = openMenu();

    fireEvent.click(within(panel).getByRole("tab", { name: "非物质文化遗产" }));

    expect(panel.querySelectorAll(".mega-col")).toHaveLength(1);
    expect(within(panel).getByRole("link", { name: /中华非遗技艺/ })).toBeInTheDocument();
    expect(within(panel).queryByRole("link", { name: /台湾史地/ })).not.toBeInTheDocument();
    expect(panel.querySelector(".map-zone-active")).toHaveAttribute("data-zone", "culture");

    fireEvent.click(within(panel).getByRole("tab", { name: "全部" }));
    expect(panel.querySelectorAll(".mega-col")).toHaveLength(5);
  });
});
