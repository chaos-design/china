export interface RouteLayoutConfig {
  immersive?: boolean;
  path: string;
  showFooter?: boolean;
  showThemePicker?: boolean;
}

export const ROUTE_LAYOUT_CONFIGS: RouteLayoutConfig[] = [
  { path: "/", showFooter: true, showThemePicker: true },
  { path: "/history/timeline", immersive: true },
  { path: "/history/policies" },
  // 「历史地理图谱」统一功能页与三条预设图层入口：默认布局（无页脚、无调色器）。
  { path: "/territory/atlas" },
  { path: "/territory/atlas/territory" },
  { path: "/territory/atlas/migration" },
  { path: "/territory/atlas/frontier" },
  // 历代疆域编年沙盘与文献来源：默认布局（卫星底图页，无页脚、无调色器）。
  { path: "/territory/chronicle" },
  { path: "/territory/sources" },
  // 职官制度：总目与三个视图，默认布局（无页脚、无调色器）。
  { path: "/history/officials" },
  { path: "/history/officials/structure" },
  { path: "/history/officials/grades" },
  { path: "/history/institutions" },
  { path: "/history/institutions/:topicId" },
  { path: "/history/imperial-exam" },
  { path: "/history/imperial-exam/:sectionId" },
  { path: "/military/sunzi-bingfa" },
  // 霍去病·封狼居胥：同一套卫星场景的「故事播放页」，默认布局。
  { path: "/military/huo-qubing-journey" },
];
