import { lazy, type ReactNode, Suspense } from "react";
import type { RouteObject } from "react-router-dom";
import { Navigate } from "react-router-dom";

import { RootLayout } from "./components/layout/root-layout";
import { RouteLoading } from "./components/route-loading";
import { HtmlResourcePage } from "./pages/html-resources/page";
import { HTML_RESOURCES } from "./pages/html-resources/resource";

const AncientChinaPoliciesReactPage = lazy(() =>
  import("./pages/ancient/china-policies").then((module) => ({
    default: module.AncientChinaPoliciesReactPage,
  })),
);
const AtlasExplorerPage = lazy(() =>
  import("./pages/ancient/china-atlas/atlas-explorer").then((module) => ({
    default: module.AtlasExplorer,
  })),
);
const FrontierAtlasPage = lazy(() =>
  import("./pages/ancient/china-atlas/frontier-page").then((module) => ({
    default: module.FrontierAtlasPage,
  })),
);
const MigrationAtlasPage = lazy(() =>
  import("./pages/ancient/china-atlas/migration-page").then((module) => ({
    default: module.MigrationAtlasPage,
  })),
);
const TerritoryAtlasPage = lazy(() =>
  import("./pages/ancient/china-atlas/territory-page").then((module) => ({
    default: module.TerritoryAtlasPage,
  })),
);
const OfficialsHubPage = lazy(() =>
  import("./pages/ancient/china-officials/hub-page").then((module) => ({
    default: module.OfficialsHubPage,
  })),
);
const RanksPage = lazy(() =>
  import("./pages/ancient/china-ranks").then((module) => ({
    default: module.RanksPage,
  })),
);
const QingOfficialsPage = lazy(() =>
  import("./pages/ancient/china-qing-officials").then((module) => ({
    default: module.QingOfficialsPage,
  })),
);
const InstitutionTopicPage = lazy(() =>
  import("./pages/ancient/china-institutions").then((module) => ({
    default: module.InstitutionTopicPage,
  })),
);
const ImperialExamPage = lazy(() =>
  import("./pages/ancient/china-imperial-exam/imperial-exam-page").then((module) => ({
    default: module.ImperialExamPage,
  })),
);
const SunziPage = lazy(() =>
  import("./pages/ancient/china-sunzi/sunzi-page").then((module) => ({
    default: module.SunziPage,
  })),
);
const AncientChinaReactPage = lazy(() =>
  import("./pages/ancient/china").then((module) => ({
    default: module.AncientChinaReactPage,
  })),
);
const HomePage = lazy(() =>
  import("./pages/home").then((module) => ({ default: module.HomePage })),
);
const NotFoundPage = lazy(() =>
  import("./pages/not-found").then((module) => ({ default: module.NotFoundPage })),
);

function withSuspense(element: ReactNode) {
  return <Suspense fallback={<RouteLoading />}>{element}</Suspense>;
}

const htmlResourceRoutes = HTML_RESOURCES.map((resource) => ({
  path: resource.path.slice(1),
  element: <HtmlResourcePage resource={resource} />,
}));

// 旧版扁平路径（如 /zhenghe）在加了分类 scope 后（/culture/zhenghe）不再直接命中，
// 这里把带 scope 的资源旧路径重定向到新路径，保证已发布的深链、书签与 llm.txt 旧 URL 不 404。
const htmlResourceRedirects = HTML_RESOURCES.flatMap((resource) => {
  const scope = resource.resource.routeScope;
  if (!scope) return [];
  const slug = resource.path.split("/").filter(Boolean).pop() ?? resource.path;
  return [{ path: slug, element: <Navigate to={resource.path} replace /> }];
});

// 分类 scope 重构：编年与制度 / 军事 / 疆域与民族 三组原先共用 /china 前缀，
// 现各自落到 /history、/military、/territory。旧 /china/* 路径全部重定向到新路径，
// 保证已发布的深链、书签与 llms.txt 旧 URL 不 404。裸 /china 仍走下方 index 重定向到 /history/timeline。
const CHINA_REDIRECTS: ReadonlyArray<readonly [string, string]> = [
  ["china/timeline", "/history/timeline"],
  ["china/policies", "/history/policies"],
  ["china/officials", "/history/officials"],
  ["china/officials/structure", "/history/officials/structure"],
  ["china/officials/grades", "/history/officials/grades"],
  ["china/institutions", "/history/institutions"],
  ["china/institutions/official-system", "/history/institutions/official-system"],
  ["china/institutions/rites", "/history/institutions/rites"],
  ["china/institutions/examinations", "/history/institutions/examinations"],
  ["china/institutions/legal-code", "/history/institutions/legal-code"],
  ["china/institutions/taxation", "/history/institutions/taxation"],
  ["china/imperial-exam", "/history/imperial-exam"],
  ["china/imperial-exam/stages", "/history/imperial-exam/stages"],
  ["china/imperial-exam/dynasties", "/history/imperial-exam/dynasties"],
  ["china/imperial-exam/compare", "/history/imperial-exam/compare"],
  ["china/sunzi-bingfa", "/military/sunzi-bingfa"],
  ["china/atlas", "/territory/atlas"],
  ["china/atlas/territory", "/territory/atlas/territory"],
  ["china/atlas/migration", "/territory/atlas/migration"],
  ["china/atlas/frontier", "/territory/atlas/frontier"],
];
const chinaRedirects = CHINA_REDIRECTS.map(([path, to]) => ({
  path,
  element: <Navigate to={to} replace />,
}));

export const routes: RouteObject[] = [
  {
    path: "/",
    element: <RootLayout />,
    children: [
      { index: true, element: withSuspense(<HomePage />) },

      { path: "china", element: <Navigate to="/history/timeline" replace /> },
      { path: "history/timeline", element: withSuspense(<AncientChinaReactPage />) },
      { path: "history/policies", element: withSuspense(<AncientChinaPoliciesReactPage />) },
      // 「历史地理图谱」已整合为一个功能页：/territory/atlas 是「全部图谱」，
      // 三条旧路径保留为预设图层的兼容入口，页内切换图层不换路由、不重挂载地图。
      { path: "territory/atlas", element: withSuspense(<AtlasExplorerPage />) },
      { path: "territory/atlas/territory", element: withSuspense(<TerritoryAtlasPage />) },
      { path: "territory/atlas/migration", element: withSuspense(<MigrationAtlasPage />) },
      { path: "territory/atlas/frontier", element: withSuspense(<FrontierAtlasPage />) },
      // 职官制度：两个视图保留各自完整页面，收敛到一个总目入口下。
      // 官制的编年沿革不另开页面，仍由 /history/institutions/official-system 承载。
      // 旧路径 /china/ranks、/china/qing-officials 已删除。
      { path: "history/officials", element: withSuspense(<OfficialsHubPage />) },
      // 图谱：按朝代切换的立体官署树与品秩礼制信息图。
      { path: "history/officials/structure", element: withSuspense(<QingOfficialsPage />) },
      // 品级：单屏沉浸立体品级树 + 资料抽屉（树 / 族谱 / 阶梯 / 追踪 / 断面）。
      { path: "history/officials/grades", element: withSuspense(<RanksPage />) },
      // 制度沿革：本节没有总览页，落到第一个仍在节内的条目。
      {
        path: "history/institutions",
        element: <Navigate to="/history/institutions/official-system" replace />,
      },
      {
        path: "history/institutions/official-system",
        element: withSuspense(<InstitutionTopicPage topicId="official-system" />),
      },
      {
        path: "history/institutions/rites",
        element: withSuspense(<InstitutionTopicPage topicId="rites" />),
      },
      {
        path: "history/institutions/examinations",
        element: withSuspense(<InstitutionTopicPage topicId="examinations" />),
      },
      {
        path: "history/institutions/legal-code",
        element: withSuspense(<InstitutionTopicPage topicId="legal-code" />),
      },
      {
        path: "history/institutions/taxation",
        element: withSuspense(<InstitutionTopicPage topicId="taxation" />),
      },
      // 三个子页共用一版式：左侧条目目录 + 右侧内容；索引路径落到第一页
      {
        path: "history/imperial-exam",
        element: <Navigate to="/history/imperial-exam/stages" replace />,
      },
      {
        path: "history/imperial-exam/stages",
        element: withSuspense(<ImperialExamPage sectionId="stages" />),
      },
      {
        path: "history/imperial-exam/dynasties",
        element: withSuspense(<ImperialExamPage sectionId="dynasties" />),
      },
      {
        path: "history/imperial-exam/compare",
        element: withSuspense(<ImperialExamPage sectionId="compare" />),
      },
      // 孙子兵法沙盘：一张常驻 3D 底图，按战役与四幕切换，页内不换路由。
      { path: "military/sunzi-bingfa", element: withSuspense(<SunziPage />) },
      ...htmlResourceRoutes,
      ...htmlResourceRedirects,
      ...chinaRedirects,
      { path: "*", element: withSuspense(<NotFoundPage />) },
    ],
  },
];
