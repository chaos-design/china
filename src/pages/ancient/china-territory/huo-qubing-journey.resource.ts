import type { PageResourceConfig } from "../../page-resources";

/**
 * 霍去病·封狼居胥的首页入口声明。
 * 截图为真实页面实拍（public/home-screenshots/huo-qubing-journey.jpg）。
 */
const huoQubingJourneyResource = {
  homeEntries: [
    {
      path: "/military/huo-qubing-journey",
      dimensions: ["军事", "历史"],
      icon: "swords",
      status: "available",
      title: "霍去病·封狼居胥",
      description:
        "霍去病封狼居胥（前123—前117）全流程讲解：疆域编年同一套卫星底图停在西汉断面，累计路线前序暗细、当前加粗，逐停靠点读叙事与《史记》《汉书》出处；前121 起攻占领地河西随年显影。",
      screenshot: "huo-qubing-journey.jpg",
      note: "截图为「封狼居胥 · 禅于姑衍」一帧（?stop=langju-119）：路线朱红当前段加粗、前序灰虚线留痕，西汉疆域为示意口径；停靠点坐标非实测定位。",
    },
  ],
} satisfies PageResourceConfig;

export default huoQubingJourneyResource;
