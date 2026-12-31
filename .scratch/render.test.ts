import { describe, it } from "vitest";
import { CHRONICLE_PERIODS } from "../src/pages/ancient/china-territory/registry";
import { buildPolitySpecs, buildZoneSpecs } from "../src/pages/ancient/china-territory/territory-overlays";
import { toMonthIndex } from "../src/pages/ancient/china-territory/chronicle-time";
import fs from "node:fs";

function render(periodId: string, year: number, monthNo = 6) {
  const period = CHRONICLE_PERIODS.find((p) => p.id === periodId)!;
  const month = toMonthIndex(year, monthNo);
  const polities = buildPolitySpecs(period, month);
  const zones = buildZoneSpecs(period, month);
  const w = 1600, h = 1000;
  const lng0 = 70, lng1 = 150, lat0 = 12, lat1 = 60;
  const X = (lng: number) => ((lng - lng0) / (lng1 - lng0)) * w;
  const Y = (lat: number) => h - ((lat - lat0) / (lat1 - lat0)) * h;
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" style="background:#0a0e14">`;
  // zones
  for (const z of zones) for (const s of z.polygons) {
    const d = s.outer.map(([la, ln], i) => `${i ? "L" : "M"}${X(ln).toFixed(1)},${Y(la).toFixed(1)}`).join(" ") + " Z" +
      s.holes.map(hh => " " + hh.map(([la, ln], i) => `${i ? "L" : "M"}${X(ln).toFixed(1)},${Y(la).toFixed(1)}`).join(" ") + " Z").join("");
    svg += `<path d="${d}" fill="${z.color}" fill-opacity="0.5" stroke="${z.color}" stroke-width="1.5"/>`;
  }
  for (const p of polities) {
    for (const s of p.polygons) {
      const d = s.outer.map(([la, ln], i) => `${i ? "L" : "M"}${X(ln).toFixed(1)},${Y(la).toFixed(1)}`).join(" ") + " Z" +
        s.holes.map(hh => " " + hh.map(([la, ln], i) => `${i ? "L" : "M"}${X(ln).toFixed(1)},${Y(la).toFixed(1)}`).join(" ") + " Z").join("");
      svg += `<path d="${d}" fill="${p.color}" fill-opacity="0.5" stroke="${p.color}" stroke-width="2" fill-rule="evenodd"/>`;
    }
    const [la, ln] = p.labelAt ?? [30, 100];
    svg += `<text x="${X(ln)}" y="${Y(la)}" fill="${p.color}" font-size="14" stroke="none">${p.name}</text>`;
  }
  svg += `</svg>`;
  fs.mkdirSync("/tmp/tch", { recursive: true });
  fs.writeFileSync(`/tmp/tch/${periodId}-${year}.svg`, svg);
  console.log(`${periodId} @${year}: ${polities.length} polities (${polities.map(p=>p.name+"="+p.polygons.length+"p").join(", ")})`);
}

describe("render", () => {
  it("dump", () => {
    render("beisong", 1105);
    render("beisong", 1123);
    render("nansong-jin", 1206);
    render("nansong-jin", 1220);
  });
});
