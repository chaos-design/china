import type { IslandSeaRegion } from "./types";

/**
 * 纳入各朝版图的岛屿与海域示意环（按期 + 政权 id 索引，在 registry 并入 polity.islands）。
 * 环为概化示意，不是实测海岸线；sea 类型用虚线表示海域/群岛范围。
 */
export const hainan: IslandSeaRegion = {
  name: "海南岛",
  kind: "island",
  ring: [
    [109.5, 18.4],
    [110.2, 18.2],
    [110.9, 18.5],
    [111.0, 19.2],
    [110.7, 19.9],
    [110.0, 20.1],
    [109.4, 19.8],
    [109.2, 19.2],
    [109.5, 18.4],
  ],
  note: "汉置珠崖、儋耳二郡，后并入南海郡；历代多属交广",
};
const taiwan: IslandSeaRegion = {
  name: "台湾岛",
  kind: "island",
  ring: [
    [120.2, 22.0],
    [120.6, 21.9],
    [121.2, 22.6],
    [121.5, 23.4],
    [121.9, 24.2],
    [121.8, 25.0],
    [121.4, 25.3],
    [120.9, 25.1],
    [120.5, 24.4],
    [120.2, 23.5],
    [120.1, 22.7],
    [120.2, 22.0],
  ],
  // 台湾本岛实控仅清 1684 设台湾府（隶福建）起，1895《马关条约》割日本止；
  // 元设澎湖巡检司、明清设巡检司，都未实际管辖台湾本岛，故不列入元/明。
  sinceYear: 1684,
  untilYear: 1895,
  untilMonth: 4,
  note: "清 1684 设台湾府隶福建，1895《马关条约》割日本；元/明仅有澎湖巡检司，未及台湾本岛",
};
const penghu: IslandSeaRegion = {
  name: "澎湖列岛",
  kind: "island",
  ring: [
    [119.35, 23.2],
    [119.6, 23.15],
    [119.75, 23.35],
    [119.7, 23.6],
    [119.45, 23.65],
    [119.3, 23.45],
    [119.35, 23.2],
  ],
  note: "宋已见于记载，元设澎湖巡检司，明清为台湾门户",
};
const nanhai: IslandSeaRegion = {
  name: "南海海域（示意）",
  kind: "sea",
  ring: [
    [112.5, 12.0],
    [114.5, 11.5],
    [116.5, 12.5],
    [117.0, 15.0],
    [116.5, 17.5],
    [114.5, 18.5],
    [112.5, 17.5],
    [112.0, 15.0],
    [112.5, 12.0],
  ],
  note: "历代海疆与航路概化示意，非实测边界",
};
// 库页岛（萨哈林岛）整岛概化示意环：与陆地掩模求交后得到真实岛形。
// 掩模已扩到整岛（东缘 145°E、南缘沿宗谷海峡），故环只需罩住全岛（西界 141.5°E
// 避鞑靼海峡对岸大陆），求交后裁出岛形；南北两朝各挂一份、时间窗独立。
const SAKHALIN_RING: ReadonlyArray<readonly [number, number]> = [
  [141.5, 45.8],
  [144.8, 45.8],
  [144.8, 54.6],
  [141.5, 54.6],
  [141.5, 45.8],
];
// 明：奴儿干都司羁縻卫所一度及岛（囊哈儿卫），永乐后宣德间渐废。
const sakhalinMing: IslandSeaRegion = {
  name: "库页岛",
  kind: "island",
  ring: SAKHALIN_RING,
  sinceYear: 1412,
  untilYear: 1434,
  note: "奴儿干都司羁縻卫所一度及库页岛（囊哈儿卫），亦失哈巡边后渐废",
};
// 清初属吉林将军辖区（吉里密），1858《瑷珲条约》后库页随外东北归俄（1875 日俄再划定）。
const sakhalinQing: IslandSeaRegion = {
  name: "库页岛",
  kind: "island",
  ring: SAKHALIN_RING,
  untilYear: 1858,
  note: "清初属吉林将军辖区，1858《瑷珲条约》后随外东北割俄",
};
const zhoushan: IslandSeaRegion = {
  name: "舟山群岛",
  kind: "island",
  ring: [
    [121.85, 29.85],
    [122.15, 29.8],
    [122.4, 29.95],
    [122.35, 30.15],
    [122.05, 30.2],
    [121.8, 30.05],
    [121.85, 29.85],
  ],
  note: "明属浙江，清为定海厅，东南海防门户",
};

export const ISLAND_SEAS: Record<string, Record<string, readonly IslandSeaRegion[]>> = {
  // 海南与南海海域在秦平岭南（-214）后才归入版图；此前属百越。
  qin: {
    "qin-empire": [
      { ...hainan, sinceYear: -214 },
      { ...nanhai, sinceYear: -214 },
    ],
  },
  "xi-han": { "han-empire": [hainan, nanhai] },
  "dong-han": { "dong-han-empire": [hainan, nanhai] },
  sanguo: { wu: [hainan, nanhai] },
  "xi-jin": { "jin-empire": [hainan, nanhai] },
  "dongjin-shiliuguo": { dongjin: [hainan, nanhai] },
  nanbeichao: {
    liusong: [hainan],
    nanqi: [{ ...hainan, sinceYear: 479 }],
    liang: [{ ...hainan, sinceYear: 502 }],
    chen: [{ ...hainan, sinceYear: 557 }],
  },
  sui: { "sui-empire": [hainan, nanhai] },
  tang: { "tang-empire": [hainan, nanhai] },
  "wudai-shiguo": { "nanhan-943": [{ ...hainan, sinceYear: 917 }] },
  beisong: { "beisong-empire": [hainan, nanhai] },
  "nansong-jin": { nansong: [hainan, penghu, nanhai] },
  // 元/明仅有澎湖巡检司，未实际管辖台湾本岛——台湾岛（清 1684–1895）不列入。
  yuan: { "yuan-empire": [hainan, penghu, nanhai] },
  ming: { "ming-empire": [hainan, penghu, zhoushan, sakhalinMing, nanhai] },
  qing: { "qing-empire": [hainan, penghu, taiwan, zhoushan, sakhalinQing, nanhai] },
};
