import type { TerritoryPatch } from "./types";

/**
 * 战争造成的局部疆域增减（示意环）。「gain」把区域并入接管方，
 * 「loss」以虚线旧疆保留在原政权名下，不形成双重控制。
 * 按月生效，关联 warId，便于地图、编年与战役小窗同步。
 */
export const TERRITORY_PATCHES: Record<string, readonly TerritoryPatch[]> = {
  zhanguo: [
    {
      id: "changping-shangdang",
      year: -260,
      month: 9,
      fromPolityId: "zhao",
      toPolityId: "qin-state",
      fromName: "赵",
      ring: [
        [112.2, 36.4],
        [113.4, 36.4],
        [113.6, 35.5],
        [112.4, 35.4],
        [112.2, 36.4],
      ],
      warId: "changping",
      note: "长平战后秦尽取赵上党，赵元气大伤。",
    },
  ],
  qin: [
    {
      id: "lingnan-baiyue",
      year: -214,
      fromPolityId: "qin-empire",
      toPolityId: "qin-empire",
      fromName: "百越",
      ring: [
        [111.0, 24.0],
        [114.0, 23.0],
        [116.0, 23.2],
        [115.0, 25.0],
        [112.0, 25.0],
        [111.0, 24.0],
      ],
      warId: "nanzheng-baiyue",
      note: "南征百越，置南海、桂林、象郡。",
    },
  ],
  "xi-han": [
    {
      id: "hexi-from-xiongnu",
      year: -121,
      fromPolityId: "han-empire",
      toPolityId: "han-empire",
      fromName: "匈奴",
      ring: [
        [98.0, 38.0],
        [102.0, 39.0],
        [104.0, 37.0],
        [100.0, 36.0],
        [98.0, 38.0],
      ],
      warId: "hexi-zhizhan",
      note: "霍去病两出河西，匈奴浑邪王降，汉得河西走廊。",
    },
  ],
  tang: [
    {
      id: "hebei-lost-anshi",
      year: 755,
      fromPolityId: "tang-empire",
      toPolityId: null,
      fromName: "安史",
      ring: [
        [114.0, 38.0],
        [118.0, 38.0],
        [119.0, 36.0],
        [115.0, 36.0],
        [114.0, 38.0],
      ],
      warId: "anshi-zhiluan",
      note: "安禄山据河北反，唐失河北道（虚线旧疆）。",
    },
    {
      id: "liangjing-recovered",
      year: 763,
      fromPolityId: "tang-empire",
      toPolityId: "tang-empire",
      fromName: "安史",
      ring: [
        [108.0, 35.0],
        [112.0, 35.0],
        [113.0, 34.0],
        [109.0, 33.0],
        [108.0, 35.0],
      ],
      warId: "anshi-zhiluan",
      note: "唐军收复长安、洛阳，两京复归。",
    },
  ],
  "nansong-jin": [
    {
      id: "huaibei-ceded-jin",
      year: 1141,
      fromPolityId: "nansong",
      toPolityId: null,
      fromName: "金",
      ring: [
        [114.0, 34.0],
        [117.5, 34.0],
        [118.0, 33.0],
        [115.0, 32.5],
        [114.0, 34.0],
      ],
      note: "绍兴和议，宋淮北之地入金（虚线旧疆）。",
    },
  ],
  ming: [
    {
      id: "hetao-lost",
      year: 1450,
      fromPolityId: "ming-empire",
      toPolityId: null,
      fromName: "鞑靼",
      // 河套（鄂尔多斯）：北界故意伸到明初疆域北缘之外（扣得干净，边界起伏
      // 也不会留下细条）；南界沿宁夏—花马池—榆林—偏关一线，宁夏镇、榆林镇
      // 仍留在明境之内。
      ring: [
        [104.8, 39.3],
        [106.6, 38.5],
        [107.4, 38.0],
        [109.8, 38.4],
        [111.0, 39.0],
        [111.6, 39.5],
        [112.2, 42.2],
        [108.0, 42.4],
        [105.0, 42.8],
        [103.3, 42.6],
        [103.5, 40.4],
        [104.8, 39.3],
      ],
      note: "景泰以后鞑靼诸部入据河套，明边备南撤至宁夏—榆林一线，套内不再实控（虚线旧疆）。",
    },
  ],
  qing: [
    {
      id: "hongkong-ceded",
      year: 1842,
      month: 8,
      fromPolityId: "qing-empire",
      toPolityId: null,
      fromName: "英国",
      ring: [
        [113.8, 22.2],
        [114.2, 22.2],
        [114.2, 22.6],
        [113.8, 22.6],
        [113.8, 22.2],
      ],
      warId: "opium-war",
      note: "《南京条约》割香港岛予英国（虚线旧疆）。",
    },
    {
      id: "taiwan-ceded",
      year: 1895,
      month: 4,
      fromPolityId: "qing-empire",
      toPolityId: null,
      fromName: "日本",
      ring: [
        [120.0, 22.0],
        [122.0, 22.0],
        [122.0, 25.3],
        [120.0, 25.3],
        [120.0, 22.0],
      ],
      warId: "jiawu-war",
      note: "《马关条约》割台湾、澎湖予日本（虚线旧疆）。",
    },
  ],
};
