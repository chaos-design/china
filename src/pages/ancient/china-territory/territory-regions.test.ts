import { describe, expect, it } from "vitest";

import { periodEndMonth, periodStartMonth, toMonthIndex } from "./chronicle-time";
import { CHRONICLE_PERIODS } from "./registry";
import { clipRingToRect, clipRingToRegion, ringBBox } from "./territory-clip";
import { pointInPolygon } from "./territory-geometry";
import { findRingSelfIntersection } from "./territory-overlays";

/**
 * 疆域区域时间线的不变量：
 * - 每个区域都落在本政权最大示意疆域的包围盒内，且裁剪后有面积；
 * - 同一政权同一月份不会同时保有重叠区域（避免一块地画两遍）；
 * - 期内任一月至少有一个区域在控（不会整块消失）。
 */
describe("territory regions", () => {
  it("every region clips into a real, non-empty territory and is chronologically ordered", () => {
    const offenders: string[] = [];
    for (const period of CHRONICLE_PERIODS) {
      for (const polity of period.polities) {
        const regions = polity.territoryRegions ?? [];
        if (regions.length === 0) continue;
        const [west, south, east, north] = ringBBox(polity.territory);
        for (let i = 0; i < regions.length; i += 1) {
          const region = regions[i];
          const [w, s, e, n] = region.clip;
          if (w >= e || s >= n) offenders.push(`${period.id}/${region.id}: 裁剪窗退化`);
          if (e <= west || w >= east || n <= south || s >= north) {
            offenders.push(`${period.id}/${region.id}: 裁剪窗完全在疆域之外`);
          }
          if (clipRingToRegion(polity.territory, region).length === 0) {
            offenders.push(`${period.id}/${region.id}: 裁剪后无有效面积`);
          }
          if (region.ring) {
            // 多边形区域必须是闭合的简单环：它的边会直接成为裸露的国界。
            const [first, last] = [region.ring[0], region.ring[region.ring.length - 1]];
            if (!first || !last || first[0] !== last[0] || first[1] !== last[1]) {
              offenders.push(`${period.id}/${region.id}: 区域环未闭合`);
            }
            const crossing = findRingSelfIntersection(region.ring);
            if (crossing) offenders.push(`${period.id}/${region.id}: 区域环自相交 ${crossing}`);
          }
          if (region.untilYear != null && region.untilYear < region.sinceYear) {
            offenders.push(`${period.id}/${region.id}: 失年早于取年`);
          }
          if (i > 0) {
            const prev = regions[i - 1];
            if (
              toMonthIndex(region.sinceYear, region.sinceMonth ?? 1) <
              toMonthIndex(prev.sinceYear, prev.sinceMonth ?? 1)
            ) {
              offenders.push(`${period.id}/${region.id}: 区域未按取得时间排序`);
            }
          }
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it("never overlaps two active regions of the same polity", () => {
    const offenders: string[] = [];
    for (const period of CHRONICLE_PERIODS) {
      const start = periodStartMonth(period);
      const end = periodEndMonth(period);
      const samples = [start, Math.round((start + end) / 2), end];
      for (const polity of period.polities) {
        const regions = polity.territoryRegions ?? [];
        for (const month of samples) {
          const active = regions.filter(
            (region) =>
              toMonthIndex(region.sinceYear, region.sinceMonth ?? 1) <= month &&
              (region.untilYear == null ||
                month <= toMonthIndex(region.untilYear, region.untilMonth ?? 12)),
          );
          // 吴、越、蜀、吴、前秦等政权在期内较晚才登场，登场前无区域是正常的；
          // 只有「已经取得过区域之后又全部消失」才算时间线空洞。
          const firstStart = Math.min(
            ...regions.map((region) => toMonthIndex(region.sinceYear, region.sinceMonth ?? 1)),
          );
          if (regions.length > 0 && active.length === 0 && month >= firstStart) {
            offenders.push(`${period.id}/${polity.id}@${month}: 无任何区域在控（时间线出现空洞）`);
          }
          for (let i = 0; i < active.length; i += 1) {
            for (let j = i + 1; j < active.length; j += 1) {
              // 带 ring 的区域允许互相多伸一截（并集后内部接缝不露），
              // 「互不重叠」只约束矩形窗。
              if (active[i].ring || active[j].ring) continue;
              const a = active[i].clip;
              const b = active[j].clip;
              const overlapW = Math.min(a[2], b[2]) - Math.max(a[0], b[0]);
              const overlapH = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
              if (overlapW > 0.01 && overlapH > 0.01) {
                offenders.push(
                  `${period.id}/${polity.id}@${month}: ${active[i].id} 与 ${active[j].id} 重叠`,
                );
              }
            }
          }
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it("keeps zone region timelines clipped, ordered and non-overlapping", () => {
    const offenders: string[] = [];
    for (const period of CHRONICLE_PERIODS) {
      for (const zone of period.controlZones ?? []) {
        const regions = zone.regions ?? [];
        if (regions.length === 0) continue;
        const all = [zone.ring, ...(zone.ringStages?.map((stage) => stage.ring) ?? [])];
        const xs = all.flatMap((ring) => ring.map((point) => point[0]));
        const ys = all.flatMap((ring) => ring.map((point) => point[1]));
        const [west, south, east, north] = [
          Math.min(...xs),
          Math.min(...ys),
          Math.max(...xs),
          Math.max(...ys),
        ];
        const extent = [
          [west, south],
          [east, south],
          [east, north],
          [west, north],
          [west, south],
        ] as const;
        for (const region of regions) {
          if (!clipRingToRect(extent, region.clip)) {
            offenders.push(`${period.id}/${zone.id}/${region.id}: 裁剪后无面积`);
          }
        }
        for (const month of [
          toMonthIndex(zone.sinceYear ?? period.startYear, zone.sinceMonth ?? 1),
          toMonthIndex(Number(zone.untilYear ?? period.endYear), zone.untilMonth ?? 12),
        ]) {
          const active = regions.filter(
            (region) =>
              toMonthIndex(region.sinceYear, region.sinceMonth ?? 1) <= month &&
              (region.untilYear == null ||
                month <= toMonthIndex(region.untilYear, region.untilMonth ?? 12)),
          );
          for (let i = 0; i < active.length; i += 1) {
            for (let j = i + 1; j < active.length; j += 1) {
              const a = active[i].clip;
              const b = active[j].clip;
              const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]);
              const h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
              if (w > 0.01 && h > 0.01) {
                offenders.push(
                  `${period.id}/${zone.id}@${month}: ${active[i].id} 与 ${active[j].id} 重叠`,
                );
              }
            }
          }
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  /**
   * 区域裁剪窗必须把本政权的真实治所罩住：漏一块，地图上就是一块凹口，
   * 而不是「这一区尚未取得」。这里对几个曾经被切掉的枢纽（河西、准噶尔、藏北、
   * 兰州、胶东）做定点校验。
   */
  it("covers the historical hubs that region clip windows used to cut off", () => {
    const hubs: Array<[string, string, Array<[string, [number, number]]>]> = [
      [
        "tang",
        "tang-empire",
        [
          ["凉州", [102.64, 37.93]],
          ["敦煌", [94.66, 40.14]],
          ["北庭", [87.6, 43.8]],
          ["交州", [105.85, 21.03]],
          ["登州", [120.75, 37.8]],
        ],
      ],
      [
        "sui",
        "sui-empire",
        [
          ["敦煌", [94.66, 40.14]],
          ["且末", [85.53, 38.13]],
          ["交州", [105.85, 21.03]],
          ["登州", [120.75, 37.8]],
        ],
      ],
      [
        "qing",
        "qing-empire",
        [
          ["伊犁", [81.3, 43.9]],
          ["乌鲁木齐", [87.6, 43.8]],
          ["喀什", [75.99, 39.47]],
          ["敦煌", [94.66, 40.14]],
          ["兰州", [103.8, 36.06]],
          ["西宁", [101.78, 36.62]],
          ["拉萨", [91.1, 29.65]],
          ["昌都", [97.17, 31.14]],
        ],
      ],
      [
        "ming",
        "ming-empire",
        [
          ["登州", [120.75, 37.8]],
          ["泉州", [118.58, 24.91]],
        ],
      ],
      [
        "xi-han",
        "han-empire",
        [
          ["疏勒", [75.99, 39.47]],
          ["交趾", [105.85, 21.03]],
        ],
      ],
    ];
    const offenders: string[] = [];
    for (const [periodId, polityId, points] of hubs) {
      const period = CHRONICLE_PERIODS.find((entry) => entry.id === periodId)!;
      const regions =
        period.polities.find((polity) => polity.id === polityId)!.territoryRegions ?? [];
      for (const [name, [lng, lat]] of points) {
        const covered = regions.some((region) =>
          region.ring
            ? pointInPolygon([lng, lat], [[...region.ring] as Array<[number, number]>])
            : lng >= region.clip[0] &&
              lng <= region.clip[2] &&
              lat >= region.clip[1] &&
              lat <= region.clip[3],
        );
        if (!covered) offenders.push(`${periodId}/${polityId}: ${name} 不在任何区域裁剪窗内`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("ships region timelines for the principal dynasty of every unified period", () => {
    const unified = [
      "xia",
      "shang",
      "xi-zhou",
      "qin",
      "xi-han",
      "dong-han",
      "xi-jin",
      "sui",
      "tang",
      "beisong",
      "nansong-jin",
      "ming",
      "qing",
    ];
    for (const id of unified) {
      const period = CHRONICLE_PERIODS.find((entry) => entry.id === id)!;
      const main = period.polities[0];
      expect(
        (main.territoryRegions ?? []).length,
        `${id}/${main.id} 缺少疆域区域时间线`,
      ).toBeGreaterThanOrEqual(2);
    }
  });
});
