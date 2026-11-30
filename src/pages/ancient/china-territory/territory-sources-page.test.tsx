import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { referencesFor } from "./chronicle-references";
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
    const expected = CHRONICLE_PERIODS.flatMap((period) => referencesFor(period.id));
    expect(links.map((link) => link.getAttribute("href"))).toEqual(expected.map((ref) => ref.url));
    expect(
      links.every((link) => {
        const url = new URL(link.href);
        return (
          url.protocol === "https:" &&
          (url.hostname === "ctext.org" || url.hostname === "zh.wikisource.org")
        );
      }),
    ).toBe(true);
    expect(screen.getByRole("link", { name: /返回沙盘/ })).toHaveAttribute(
      "href",
      "/china/territory-chronicle",
    );
  });
});
