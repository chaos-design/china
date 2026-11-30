import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { CHRONICLE_ERAS, CHRONICLE_PERIODS, periodsOfEra } from "./registry";
import { TerritoryReferencePage } from "./territory-reference-page";

describe("TerritoryReferencePage", () => {
  it("lays out all 20 periods grouped by era with links back to the sandbox", () => {
    render(
      <MemoryRouter>
        <TerritoryReferencePage />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { name: /历代疆域总览/ })).toBeInTheDocument();
    expect(document.querySelectorAll(".tch-ref-card")).toHaveLength(CHRONICLE_PERIODS.length);
    for (const era of CHRONICLE_ERAS) {
      expect(
        screen.getByRole("region", {
          name: new RegExp(
            era === "pre-qin"
              ? "先秦"
              : era === "qin-han"
                ? "秦汉"
                : era === "wei-jin"
                  ? "魏晋"
                  : era === "sui-tang"
                    ? "隋唐"
                    : era === "song-yuan"
                      ? "宋元"
                      : "明清",
          ),
        }),
      ).toBeInTheDocument();
    }
    const links = Array.from(document.querySelectorAll<HTMLAnchorElement>(".tch-ref-card"));
    expect(links[0].getAttribute("href")).toContain("/china/territory-chronicle?date=");
    expect(screen.getByRole("link", { name: /返回沙盘/ })).toBeInTheDocument();
  });

  it("shows each period's capital, polity and war counts", () => {
    render(
      <MemoryRouter>
        <TerritoryReferencePage />
      </MemoryRouter>,
    );
    const qin = CHRONICLE_PERIODS.find((period) => period.id === "qin")!;
    const card = document.querySelectorAll(".tch-ref-card")[CHRONICLE_PERIODS.indexOf(qin)];
    expect(card?.textContent).toContain(String(qin.wars.length));
    expect(card?.textContent).toContain(String(qin.polities.length));
  });

  it("keeps era groups populated", () => {
    for (const era of CHRONICLE_ERAS) {
      expect(periodsOfEra(era).length).toBeGreaterThan(0);
    }
  });
});
