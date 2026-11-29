import type { IslandSeaRegion } from "./types";

/**
 * 纳入各朝版图的岛屿与海域示意环（按期 + 政权 id 索引，在 registry 并入 polity.islands）。
 * 环为概化示意，不是实测海岸线；sea 类型用虚线表示海域/群岛范围。
 */
const hainan: IslandSeaRegion = {
  name: "海南岛",
  kind: "island",
  ring: [
    [109.2, 18.2],
    [111.0, 18.2],
    [111.0, 20.1],
    [109.2, 20.1],
    [109.2, 18.2],
  ],
  note: "汉置珠崖、儋耳二郡，后并入南海郡；历代多属交广",
};
const taiwan: IslandSeaRegion = {
  name: "台湾岛",
  kind: "island",
  ring: [
    [120.1, 21.9],
    [121.9, 21.9],
    [121.9, 25.3],
    [120.1, 25.3],
    [120.1, 21.9],
  ],
  note: "元澎湖巡检司渐及台湾，清 1684 设台湾府隶福建",
};
const penghu: IslandSeaRegion = {
  name: "澎湖列岛",
  kind: "island",
  ring: [
    [119.3, 23.2],
    [119.7, 23.2],
    [119.7, 23.6],
    [119.3, 23.6],
    [119.3, 23.2],
  ],
  note: "宋已见于记载，元设澎湖巡检司，明清为台湾门户",
};
const nanhai: IslandSeaRegion = {
  name: "南海海域（示意）",
  kind: "sea",
  ring: [
    [112.0, 10.0],
    [117.0, 10.0],
    [117.0, 20.0],
    [112.0, 20.0],
    [112.0, 10.0],
  ],
  note: "历代海疆与航路概化示意，非实测边界",
};
const sakhalin: IslandSeaRegion = {
  name: "库页岛",
  kind: "island",
  ring: [
    [141.0, 45.8],
    [142.0, 45.8],
    [142.0, 54.4],
    [141.0, 54.4],
    [141.0, 45.8],
  ],
  note: "清初属吉林将军辖区，1689《尼布楚条约》后仍属清",
};
const zhoushan: IslandSeaRegion = {
  name: "舟山群岛",
  kind: "island",
  ring: [
    [121.8, 29.8],
    [122.4, 29.8],
    [122.4, 30.2],
    [121.8, 30.2],
    [121.8, 29.8],
  ],
  note: "明属浙江，清为定海厅，东南海防门户",
};

export const ISLAND_SEAS: Record<string, Record<string, readonly IslandSeaRegion[]>> = {
  qin: { "qin-empire": [hainan, nanhai] },
  "xi-han": { "han-empire": [hainan, nanhai] },
  "dong-han": { "dong-han-empire": [hainan, nanhai] },
  sui: { "sui-empire": [hainan, nanhai] },
  tang: { "tang-empire": [hainan, nanhai] },
  beisong: { "beisong-empire": [hainan, nanhai] },
  "nansong-jin": { nansong: [hainan, penghu, nanhai] },
  yuan: { "yuan-empire": [hainan, penghu, taiwan, nanhai] },
  ming: { "ming-empire": [hainan, penghu, taiwan, zhoushan, nanhai] },
  qing: { "qing-empire": [hainan, penghu, taiwan, zhoushan, sakhalin, nanhai] },
};
