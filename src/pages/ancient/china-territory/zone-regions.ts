import type { TerritoryRegion } from "./types";

/**
 * 起义 / 割据地盘的区域时间线：与疆域同一套「按年月并集 / 移除」模型。
 *
 * `clip` 是对该势力**当前阶段轮廓**的裁剪窗，因此地图上看到的是逐块夺取、
 * 逐块丢失的过程，而不是整块地盘突然出现。只保留同时保有多块地盘、必须
 * 逐块得失的势力（安史叛军、元末红巾军）；其余起义 / 割据势力的地盘演变
 * 由 `territory-evolution.ts` 的阶段轮廓表达（每阶段一条不规则闭环）。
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
      // 三块分区互不重叠：河北（含幽燕辽东）、河南（河济之间至洛阳）、关中（潼关以西）。
      rg("as-hebei", "河北", [114, 35.5, 121, 41.4], 755, "安禄山起范阳，河北三镇皆叛。", {
        sinceMonth: 12,
      }),
      rg("as-henan", "河南", [110, 34.4, 114, 41.4], 756, "叛军渡河，陷陈留、荥阳，攻洛阳。", {
        sinceMonth: 6,
        untilYear: 757,
        untilMonth: 11,
        untilNote: "唐借回纥兵反攻，收复两京，叛军退出河南。",
      }),
      rg("as-guanzhong", "关中", [108, 33, 114, 34.4], 756, "潼关失守，玄宗奔蜀，长安陷落。", {
        sinceMonth: 6,
        untilYear: 757,
        untilMonth: 11,
        untilNote: "香积寺之战后唐军收复长安。",
      }),
      rg("as-luoyang", "洛阳", [110, 34.4, 114, 41.4], 759, "史思明再陷洛阳，叛军复张。", {
        sinceMonth: 3,
        untilYear: 762,
        untilMonth: 12,
        untilNote: "唐军合围，史朝义走死，河北复归唐。",
      }),
    ],
  },
  yuan: {
    "hongjin-realm": [
      rg("hj-yingzhou", "颍州", [114.8, 32.6, 117.2, 34.6], 1351, "刘福通起于颍州，以红巾为号。", {
        sinceMonth: 5,
        untilYear: 1354,
      }),
      rg("hj-zhongyuan", "中原", [112.6, 32.0, 120.4, 37.8], 1355, "红巾军数路并进，中原大乱。", {
        sinceMonth: 1,
      }),
      rg("hj-shandong", "山东", [117.2, 36.6, 120.8, 41.0], 1358, "毛贵北上，逼近大都。", {
        sinceMonth: 1,
        untilYear: 1359,
        untilNote: "察罕帖木儿反攻，红巾军退出山东。",
      }),
      // 朱元璋取集庆后的江东地盘由 territory-evolution 的 zhuwu-realm 单独叙述。
    ],
  },
};
