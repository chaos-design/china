import type { TerritoryRegion } from "./types";

/**
 * 起义 / 割据地盘的区域时间线：与疆域同一套「按年月并集 / 移除」模型。
 *
 * `clip` 是对该势力**最大地盘**（基础环与各阶段环中最大者）的裁剪窗，
 * 因此地图上看到的是逐块夺取、逐块丢失的过程，而不是整块地盘突然出现。
 * 只取史籍有明确年份的节点；月份无载者只写年。
 */
function rg(
  id: string,
  name: string,
  clip: readonly [number, number, number, number],
  sinceYear: number,
  note: string,
  extra: Partial<TerritoryRegion> = {},
): TerritoryRegion {
  return { id, name, clip, sinceYear, note, ...extra };
}

export const ZONE_REGIONS: Record<string, Record<string, readonly TerritoryRegion[]>> = {
  tang: {
    "anshi-realm": [
      rg("as-hebei", "河北", [114, 38, 118, 40], 755, "安禄山起范阳，河北三镇皆叛。", {
        sinceMonth: 12,
      }),
      rg("as-henan", "河南", [110, 35, 114, 40], 756, "叛军渡河，陷陈留、荥阳，攻洛阳。", {
        sinceMonth: 6,
        untilYear: 757,
        untilMonth: 11,
        untilNote: "唐借回纥兵反攻，收复两京，叛军退出河南。",
      }),
      rg("as-guanzhong", "关中", [110, 33, 114, 35], 756, "潼关失守，玄宗奔蜀，长安陷落。", {
        sinceMonth: 6,
        untilYear: 757,
        untilMonth: 11,
        untilNote: "香积寺之战后唐军收复长安。",
      }),
      rg("as-luoyang", "洛阳", [111, 35, 114, 40], 759, "史思明再陷洛阳，叛军复张。", {
        sinceMonth: 3,
        untilYear: 762,
        untilMonth: 12,
        untilNote: "唐军合围，史朝义走死，河北复归唐。",
      }),
    ],
    "huangchao-realm": [
      rg("hc-puzhou", "濮州", [113, 33, 115, 35], 875, "王仙芝、黄巢起于濮州，流动作战。", {
        untilYear: 879,
        untilNote: "黄巢南下，濮州根据地放弃。",
      }),
      rg("hc-jiangnan", "江南", [110, 24, 118, 30], 879, "渡江南下，克广州，转战岭南、荆襄。", {
        untilYear: 884,
      }),
      rg("hc-changan", "长安", [110, 30, 114, 35], 880, "入潼关、占长安，建立大齐。", {
        sinceMonth: 12,
        untilYear: 883,
        untilMonth: 1,
        untilNote: "李克用破巢军，黄巢退出长安。",
      }),
    ],
  },
  yuan: {
    "hongjin-realm": [
      rg("hj-yingzhou", "颍州", [115, 33, 117, 34.5], 1351, "刘福通起于颍州，以红巾为号。", {
        sinceMonth: 5,
        untilYear: 1354,
      }),
      rg("hj-zhongyuan", "中原", [113, 33, 119, 36], 1355, "红巾军数路并进，中原大乱。", {
        sinceMonth: 1,
      }),
      rg("hj-jiangnan", "江南", [114, 30, 119, 33], 1356, "朱元璋取集庆，据江东。", {
        sinceMonth: 3,
      }),
      rg("hj-shandong", "山东", [117, 36, 120, 40], 1358, "毛贵北上，逼近大都。", {
        sinceMonth: 1,
        untilYear: 1359,
        untilNote: "察罕帖木儿反攻，红巾军退出山东。",
      }),
    ],
  },
  ming: {
    "lizicheng-realm": [
      rg("lz-shanbei", "陕北", [108, 35.5, 110, 37.5], 1627, "陕北灾荒，李自成起于米脂。", {
        sinceMonth: 1,
        untilYear: 1639,
      }),
      rg("lz-henan", "河南", [110, 32, 113, 37], 1640, "转战河南、湖广，队伍迅速壮大。", {
        sinceMonth: 1,
        untilYear: 1642,
      }),
      rg("lz-guanzhong", "关中", [105, 31, 110, 35], 1643, "攻占西安，建立大顺。", {
        sinceMonth: 1,
        untilYear: 1644,
        untilMonth: 4,
        untilNote: "山海关战败，大顺军退出关中。",
      }),
      rg("lz-beijing", "北京", [110, 35, 117, 41], 1644, "攻入北京，崇祯自缢。", {
        sinceMonth: 3,
        untilYear: 1644,
        untilMonth: 4,
        untilNote: "清吴联军入关，大顺军西退。",
      }),
    ],
  },
  qing: {
    "sanfan-realm": [
      rg("sf-yunnan", "云南", [104, 23, 108, 26], 1673, "吴三桂反于云南，据滇黔。", {
        sinceMonth: 12,
      }),
      rg("sf-guizhou", "贵州", [104, 26, 110, 29], 1674, "贵州响应，叛军东进。", { sinceMonth: 1 }),
      rg("sf-huguang", "湖广", [110, 26, 113, 32], 1676, "尚之信、耿精忠响应，控制南方数省。", {
        sinceMonth: 1,
        untilYear: 1680,
        untilNote: "清军收复湘桂，叛军退保云南。",
      }),
    ],
    "taiping-realm": [
      rg("tp-jintian", "金田", [109.5, 23.5, 111, 25], 1851, "金田起义，据桂平山区。", {
        sinceMonth: 1,
        untilYear: 1852,
      }),
      rg("tp-tianjing", "天京", [114, 29, 119, 32], 1853, "攻占南京，定都天京。", {
        sinceMonth: 3,
        untilYear: 1864,
        untilMonth: 7,
        untilNote: "湘军破天京，太平天国亡。",
      }),
      rg("tp-wangan", "皖赣", [113, 28, 114, 33], 1856, "西征北伐，控制长江中下游数省。", {
        sinceMonth: 1,
        untilYear: 1862,
        untilNote: "湘军合围，地盘日蹙。",
      }),
    ],
  },
};
