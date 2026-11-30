import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { CHRONICLE_PERIODS } from "./registry";
import { TerritorySourcesPage } from "./territory-sources-page";

describe("TerritorySourcesPage", () => {
  it("lists per-dynasty references with outbound links", () => {
    render(
      <MemoryRouter>
        <TerritorySourcesPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { name: /历代文献来源/ })).toBeInTheDocument();
    expect(document.querySelectorAll(".tch-sources-card")).toHaveLength(CHRONICLE_PERIODS.length);
    const links = Array.from(document.querySelectorAll<HTMLAnchorElement>(".tch-sources-card a"));
    expect(links.length).toBeGreaterThan(40);
    expect(links.every((link) => link.href === link.getAttribute("href"))).toBe(true);
    expect(screen.getByRole("link", { name: /返回沙盘/ })).toHaveAttribute(
      "href",
      "/china/territory-chronicle",
    );
  });
});
