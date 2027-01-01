import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { referencesFor } from "./chronicle-references";
import { MUSEUM_REFERENCES } from "./museum-references";
import { CHRONICLE_PERIODS } from "./registry";
import { TerritorySourcesPage } from "./territory-sources-page";

describe("TerritorySourcesPage", () => {
  it("lists period references and museum resources with outbound links", () => {
    render(
      <MemoryRouter>
        <TerritorySourcesPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { name: /历代文献来源/ })).toBeInTheDocument();
    const cards = Array.from(document.querySelectorAll<HTMLElement>(".tch-sources-card"));
    expect(cards).toHaveLength(CHRONICLE_PERIODS.length + MUSEUM_REFERENCES.length);

    const linksOf = (nodes: HTMLElement[]) =>
      nodes.flatMap((card) =>
        Array.from(card.querySelectorAll<HTMLAnchorElement>("a")).map((link) =>
          link.getAttribute("href"),
        ),
      );
    const literature = linksOf(cards.slice(0, CHRONICLE_PERIODS.length));
    const museums = linksOf(cards.slice(CHRONICLE_PERIODS.length));
    const expected = CHRONICLE_PERIODS.flatMap((period) => referencesFor(period.id));
    expect(literature).toEqual(expected.map((ref) => ref.url));
    expect(museums).toEqual(MUSEUM_REFERENCES.map((ref) => ref.url));

    const allHrefs = [...literature, ...museums];
    expect(
      allHrefs.every((href) => {
        const url = new URL(href ?? "");
        return url.protocol === "https:";
      }),
    ).toBe(true);
    expect(screen.getByRole("link", { name: /返回沙盘/ })).toHaveAttribute(
      "href",
      "/territory/territory-chronicle",
    );
  });
});
