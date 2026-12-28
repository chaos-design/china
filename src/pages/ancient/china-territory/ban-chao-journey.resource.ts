import type { PageResourceConfig } from "../../page-resources";

/**
 * 班超·西域之旅的首页入口声明。
 * 截图为真实页面实拍（public/home-screenshots/ban-chao-journey.jpg）。
 */
const banChaoJourneyResource = {
  homeEntries: [
    {
      path: "/military/ban-chao-journey",
      dimensions: ["军事", "历史"],
      icon: "swords",
      status: "available",
      title: "班超·西域之旅",
      description:
        "班超出使西域（74—102）14 站全流程讲解：疆域编年同一套卫星底图停在东汉断面，累计路线前序暗细、当前加粗，逐停靠点读叙事与《后汉书》出处。",
      screenshot: "ban-chao-journey.jpg",
      note: "截图为「鄯善 · 火攻虏营」一帧（?stop=shanshan-74）：路线朱红当前段加粗、前序灰虚线留痕，东汉疆域为示意口径；停靠点坐标非实测定位。",
    },
  ],
} satisfies PageResourceConfig;

export default banChaoJourneyResource;
