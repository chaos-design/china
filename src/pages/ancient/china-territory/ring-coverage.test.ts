import { describe, expect, it } from "vitest";

import { CHRONICLE_PERIODS } from "./registry";
import { type Polygon, pointInPolygon } from "./territory-geometry";

/**
 * 疆域环必须罩住自家都城与重镇。
 *
 * 环只做过「都城落在包围盒内」的粗检，于是出现过蜀汉的成都、前秦的长安、
 * 后晋的开封画在自家疆域之外，以及元朝的环只到华北——城市标记悬在无主地上，
 * 是「疆域缺块」最直接的来源。这里按「点是否落在最大示意疆域环内」逐个校验。
 */
function asPolygon(ring: readonly (readonly [number, number])[]): Polygon {
  return [ring.map(([lng, lat]) => [lng, lat])];
}

describe("疆域环覆盖自家都城与重镇", () => {
  for (const period of CHRONICLE_PERIODS) {
    for (const polity of period.polities) {
      it(`${period.name} · ${polity.name}`, () => {
        const territory = asPolygon(polity.territory);
        for (const place of [...polity.capitals, ...(polity.cities ?? [])]) {
          expect(
            pointInPolygon(place.ll, territory),
            `${place.name} [${place.ll.join(",")}] 应落在 ${polity.name} 的最大示意疆域内`,
          ).toBe(true);
        }
      });
    }
  }
});
