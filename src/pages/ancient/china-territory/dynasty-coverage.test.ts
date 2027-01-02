import { describe, expect, it } from "vitest";

import { toMonthIndex } from "./chronicle-time";
import { getChroniclePeriod } from "./registry";
import { pointInPolygon } from "./territory-geometry";
import { buildPolitySpecs } from "./territory-overlays";

/**
 * 各朝代「核心城市在控」不变量（与北宋东南沿海测试同一口径）。
 * 城市取各政权在位期内的年份，判定落在该期渲染疆域内——捕获漏涂的
 * 海岸线/内陆地（北宋东南沿海曾把宁波/泉州等画在离岸几十公里处）。
 */

function specsCache() {
  const cache = new Map<string, ReturnType<typeof buildPolitySpecs>>();
  return (periodId: string, month: number) => {
    const key = `${periodId}@${month}`;
    let specs = cache.get(key);
    if (!specs) {
      specs = buildPolitySpecs(getChroniclePeriod(periodId), month);
      cache.set(key, specs);
    }
    return specs;
  };
}

function specsContainCity(
  specs: ReturnType<typeof buildPolitySpecs>,
  ll: readonly [number, number],
): boolean {
  for (const spec of specs) {
    for (const poly of spec.polygons) {
      const ring = poly.outer.map(([lat, lng]) => [lng, lat] as [number, number]);
      if (pointInPolygon(ll, [ring])) return true;
    }
  }
  return false;
}

describe("dynasty coverage", () => {
  it("each period's core cities sit inside its rendered territory", () => {
    // 每条 [期, 年, 城市, 坐标]；同年多城复用一次 buildPolitySpecs（缓存）。
    const checks: Array<[string, number, string, readonly [number, number]]> = [
      // 西周：镐京/洛邑
      ["xi-zhou", -800, "镐京", [108.9, 34.2]],
      ["xi-zhou", -800, "洛邑", [112.4, 34.6]],
      // 战国：齐临淄、秦咸阳
      ["zhanguo", -250, "临淄", [118.3, 36.8]],
      ["zhanguo", -250, "咸阳", [108.7, 34.3]],
      // 秦：咸阳、九原、陇西
      ["qin", -210, "咸阳", [108.7, 34.3]],
      ["qin", -210, "九原", [109.7, 40.7]],
      ["qin", -210, "陇西", [103.2, 35.4]],
      // 西汉：长安、敦煌
      ["xi-han", 60, "长安", [108.9, 34.2]],
      ["xi-han", 60, "敦煌", [94.66, 40.14]],
      // 东汉：洛阳、武威
      ["dong-han", 130, "洛阳", [112.4, 34.6]],
      ["dong-han", 130, "武威", [102.6, 37.9]],
      // 三国：成都/建业/邺城
      ["sanguo", 235, "成都", [104.06, 30.67]],
      ["sanguo", 235, "建业", [118.8, 32.0]],
      ["sanguo", 235, "邺城", [114.6, 36.6]],
      // 东晋：建康、江陵
      ["dongjin-shiliuguo", 350, "建康", [118.8, 32.0]],
      ["dongjin-shiliuguo", 350, "江陵", [112.2, 30.3]],
      // 隋：大兴
      ["sui", 600, "大兴", [108.9, 34.2]],
      // 唐：长安、敦煌、北庭、扬州
      ["tang", 740, "长安", [108.9, 34.2]],
      ["tang", 740, "敦煌", [94.66, 40.14]],
      ["tang", 740, "北庭", [87.6, 43.8]],
      ["tang", 740, "扬州", [119.42, 32.39]],
      // 五代（后晋在位）：汴州
      ["wudai-shiguo", 940, "汴州", [114.35, 34.8]],
      // 北宋：开封、泉州
      ["beisong", 1050, "开封", [114.35, 34.75]],
      ["beisong", 1050, "泉州", [118.58, 24.91]],
      // 南宋：临安、鄂州
      ["nansong-jin", 1180, "临安", [120.16, 30.25]],
      ["nansong-jin", 1180, "鄂州", [114.3, 30.55]],
      // 元：大都、岭北、大理
      ["yuan", 1300, "大都", [116.4, 39.9]],
      ["yuan", 1300, "岭北", [117.6, 43.0]],
      ["yuan", 1300, "大理", [100.2, 25.6]],
      // 明：南京、北京、大同
      ["ming", 1450, "南京", [118.8, 32.0]],
      ["ming", 1450, "北京", [116.4, 39.9]],
      ["ming", 1450, "大同", [113.3, 39.9]],
      // 清：北京、乌里雅苏台、伊犁（1759 灭准噶尔后入清）
      ["qing", 1780, "北京", [116.4, 39.9]],
      ["qing", 1780, "乌里雅苏台", [104.4, 47.2]],
      ["qing", 1780, "伊犁", [81.3, 43.9]],
    ];
    const specsFor = specsCache();
    const missing: string[] = [];
    for (const [periodId, year, city, ll] of checks) {
      if (!specsContainCity(specsFor(periodId, toMonthIndex(year, 6)), ll)) {
        missing.push(`${periodId}@${year} ${city}`);
      }
    }
    expect(missing).toEqual([]);
  }, 600_000);
});
