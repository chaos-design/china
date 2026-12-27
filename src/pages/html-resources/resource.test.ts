import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import htmlResourcesPageResource, {
  buildHtmlResources,
  getHtmlResourceRoutePath,
  getHtmlResourceTitle,
  HTML_RESOURCES,
  inlineHtmlDataResources,
} from "./resource";

describe("html resource metadata", () => {
  it("builds kebab-case routes from html file names split by hyphen and underscore", () => {
    expect(getHtmlResourceRoutePath("ancient_china.html")).toBe("/ancient-china");
    expect(getHtmlResourceRoutePath("ancient-china_policies.html")).toBe("/ancient-china-policies");
    // 分类 scope 前缀加在斜杠前；缺省保持扁平斜杠。
    expect(getHtmlResourceRoutePath("zhenghe.html", "culture")).toBe("/culture/zhenghe");
    expect(getHtmlResourceRoutePath("taiwan.html", "region")).toBe("/region/taiwan");
    expect(getHtmlResourceRoutePath("taiwan.html")).toBe("/taiwan");
    // scope 容忍书写差异（首尾斜杠 / 空格），统一成单段。
    expect(getHtmlResourceRoutePath("silk-road.html", "/culture/")).toBe("/culture/silk-road");
  });

  it("keeps empty split segments out of generated route paths", () => {
    expect(getHtmlResourceRoutePath("ancient__china--timeline.html")).toBe(
      "/ancient-china-timeline",
    );
  });

  it("rejects empty html resource file names", () => {
    expect(() => getHtmlResourceRoutePath("__--.html")).toThrow("Invalid html resource file name");
  });

  it("extracts normalized titles from html and falls back when no title exists", () => {
    expect(getHtmlResourceTitle("<title> 朝代浮岛 \n 时间长河 </title>", "fallback")).toBe(
      "朝代浮岛 时间长河",
    );
    expect(getHtmlResourceTitle("<main>无标题</main>", "fallback")).toBe("fallback");
  });

  it("indexes html files and pairs them with JSON metadata without loading their payloads", () => {
    expect(HTML_RESOURCES).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          fileName: "ancient_china.html",
          loadDocument: expect.any(Function),
          path: "/ancient-china",
          resource: expect.objectContaining({
            homeEntries: [
              expect.objectContaining({
                title: "朝代浮岛旧版页",
              }),
            ],
          }),
        }),
        expect.objectContaining({
          fileName: "intangible-culture-heritage.html",
          path: "/culture/intangible-culture-heritage",
          resource: expect.objectContaining({
            homeEntries: [
              expect.objectContaining({
                title: "中华非遗技艺",
              }),
            ],
          }),
        }),
        expect.objectContaining({
          fileName: "liberation-war.html",
          path: "/region/liberation-war",
          resource: expect.objectContaining({
            homeEntries: [
              expect.objectContaining({
                title: "解放战争沙盘",
              }),
            ],
          }),
        }),
        expect.objectContaining({
          fileName: "silk-road.html",
          path: "/culture/silk-road",
          resource: expect.objectContaining({
            homeEntries: [
              expect.objectContaining({
                title: "丝绸之路与海疆发展史",
              }),
            ],
          }),
        }),
        expect.objectContaining({
          fileName: "taiwan.html",
          path: "/region/taiwan",
          resource: expect.objectContaining({
            homeEntries: [
              expect.objectContaining({
                title: "台湾史地",
              }),
            ],
          }),
        }),
        expect.objectContaining({
          fileName: "siduchishui.html",
          path: "/region/siduchishui",
          resource: expect.objectContaining({
            homeEntries: [
              expect.objectContaining({
                title: "四渡赤水战役交互沙盘",
              }),
            ],
          }),
        }),
      ]),
    );

    // The eager index must not carry the HTML text, otherwise it lands in the main chunk.
    for (const resource of HTML_RESOURCES) {
      expect(resource).not.toHaveProperty("html");
      expect(resource).not.toHaveProperty("title");
    }
  });

  it("loads html payloads and inlined JSON data on demand", async () => {
    const loadDocument = (path: string) => {
      const resource = HTML_RESOURCES.find((entry) => entry.path === path);

      if (!resource) {
        throw new Error(`Missing html resource route: ${path}`);
      }

      return resource.loadDocument();
    };

    await expect(loadDocument("/ancient-china")).resolves.toEqual(
      expect.objectContaining({
        html: expect.stringContaining("<!DOCTYPE html>"),
        title: "朝代浮岛 · 时间长河 · 中国朝代与少数民族 3D 编年图",
      }),
    );
    await expect(loadDocument("/culture/intangible-culture-heritage")).resolves.toEqual(
      expect.objectContaining({ title: "中华非遗 · 二十项瑰宝" }),
    );

    const heritage = await loadDocument("/culture/intangible-culture-heritage");
    expect(heritage.html).toContain('"name": "中国剪纸"');
    expect(heritage.html).not.toContain('data-resource="intangible-culture-heritage.json"');

    const silkRoad = await loadDocument("/culture/silk-road");
    expect(silkRoad.title).toBe("中国各朝代丝绸之路与海疆发展史 · 世界地图版");
    expect(silkRoad.html).toContain('"ERAS": [');
    expect(silkRoad.html).not.toContain('data-resource="silk-road.json"');

    const liberationWar = await loadDocument("/region/liberation-war");
    expect(liberationWar.title).toBe("解放战争 · 历史地理交互图");
    expect(liberationWar.html).toContain('"STAGES": [');
    expect(liberationWar.html).toContain('"PROVINCES": [');
    expect(liberationWar.html).not.toContain('data-resource="liberation-war.json"');
    // v2 数据模型：3D 高程、逐战役军事要素、控制区翻转与时间轴事件
    expect(liberationWar.html).toContain('"TERRAIN": {');
    expect(liberationWar.html).toContain('"CONTROL": [');
    expect(liberationWar.html).toContain('"CITY_FLIPS": [');
    expect(liberationWar.html).toContain('"EVENTS": [');
    expect(liberationWar.html).toContain('"TIMELINE": {');
    // 引擎已从 SVG 换到 canvas 3D 沙盘：不再有旧的 SVG 标记节点与过冲入场动画
    expect(liberationWar.html).not.toContain("warSvg");
    expect(liberationWar.html).not.toContain("markerIn");
    expect(liberationWar.html).toContain('id="dynCv"');
    const lwPayload = /<script type="application\/json" id="ndata">\n([\s\S]*?)\n<\/script>/.exec(
      liberationWar.html,
    )?.[1];
    const lwData = JSON.parse(lwPayload ?? "{}") as {
      TERRAIN: { plateaus: unknown[]; basins: unknown[]; ridges: unknown[] };
      CONTROL: { prov: string; d: string }[];
      STAGES: { battles: { t0: string; t1: string; ops: Record<string, unknown[]> }[] }[];
      PROVINCES: { n: string }[];
    };
    // 每场战役都带军事要素（进攻/防守/合围/突破/撤退至少其一）与推进时间窗
    const battles = lwData.STAGES.flatMap((s) => s.battles);
    expect(battles.length).toBeGreaterThan(30);
    for (const b of battles) {
      expect(b.t0).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(b.t1).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(b.t0 <= b.t1).toBe(true);
      expect(Object.values(b.ops).some((arr) => arr.length > 0)).toBe(true);
    }
    // 控制区翻转的省份必须都在底图省份清单内
    const provNames = new Set(lwData.PROVINCES.map((p) => p.n));
    for (const c of lwData.CONTROL) {
      expect(provNames.has(c.prov)).toBe(true);
    }
    // 高程数据非空（3D 沙盘依赖）
    expect(lwData.TERRAIN.ridges.length).toBeGreaterThan(15);
    expect(lwData.TERRAIN.plateaus.length).toBeGreaterThan(0);
    expect(lwData.TERRAIN.basins.length).toBeGreaterThan(0);

    const siduchishui = await loadDocument("/region/siduchishui");
    expect(siduchishui.title).toBe("四渡赤水战役 · 交互式战争沙盘");
    expect(siduchishui.html).toContain("四渡赤水战役 · 交互式战争沙盘");
    expect(siduchishui.html).not.toContain('data-resource="siduchishui.json"');

    const taiwan = await loadDocument("/region/taiwan");
    expect(taiwan.title).toBe("台湾 · 山海之间的百年");
    expect(taiwan.html).toContain('"id": "humiliation"');
    expect(taiwan.html).not.toContain('data-resource="taiwan.json"');
    // 侧栏导航取代顶部分页：不再有 role=tablist 的工具条
    expect(taiwan.html).not.toContain('role="tablist"');
    // 章节面板不再使用 role=tabpanel（侧栏 nav 直接切换，无需 ARIA tab 语义）
    expect(taiwan.html).not.toContain('role="tabpanel"');
    // 正文区不再出现「卷x」：章节头只留意象字，分页按钮用目次名，不显示「5 卷」计数
    expect(taiwan.html).not.toContain("renderInline(ch.index) + ' · '");
    // 侧栏 nav 项直接使用 ch.nav，不再创建 pager dots
    expect(taiwan.html).toContain('li.innerHTML = \'<span class="nav-idx"');
    expect(taiwan.html).not.toContain("pagerCount");
    // 时间轴：竖线与圆点共用 --tl-axis，年份换行而非省略号截断
    expect(taiwan.html).toContain("left:var(--tl-axis)");
    expect(taiwan.html).toContain("left:calc(var(--tl-axis) - 4px)");
    expect(taiwan.html).not.toMatch(/\.tl-year\{[^}]*text-overflow:ellipsis/);
    // 地图由数据里的经纬度投影生成，不是写死的 path
    expect(taiwan.html).toContain('"projection"');
    // 全文简体：繁体常见字形不应出现
    for (const traditional of ["臺灣", "歷史", "戰爭", "學習", "東西南北"]) {
      expect(taiwan.html).not.toContain(traditional);
    }

    // 真实影像块：内联 payload 里的每个 src 都必须指向真实存在的 public 文件，
    // 防止历史地图/照片死链（jsdom 不加载图片，只有这里能查）。
    const payload = /<script type="application\/json" id="ndata">\n([\s\S]*?)\n<\/script>/.exec(
      taiwan.html,
    )?.[1];
    expect(payload).toBeTruthy();
    const taiwanData = JSON.parse(payload ?? "{}") as {
      chapters: { blocks: { type: string; id?: string; src?: string }[] }[];
    };
    const blocks = taiwanData.chapters.flatMap((chapter) => chapter.blocks);

    const imageSrcs = blocks
      .filter((block) => block.type === "image")
      .map((block) => block.src)
      .filter((src): src is string => typeof src === "string");
    expect(imageSrcs.length).toBeGreaterThan(0);
    const publicRoot = join(process.cwd(), "public");
    for (const src of imageSrcs) {
      expect(src).toMatch(/^\/taiwan\//);
      expect(() => readFileSync(join(publicRoot, src.slice(1)))).not.toThrow();
    }

    // art 块按 id 去 ART_SVG 取画稿。id 拼错时 renderArt 返回空串，
    // 页面上是"标题还在、画没了"，jsdom 里也只有一句空字符串，必须在这里钉住。
    const artIds = blocks.filter((block) => block.type === "art").map((block) => block.id);
    expect(artIds.length).toBeGreaterThan(0);
    const registry = /var ART_SVG = \{([\s\S]*?)\n {2}\};/u.exec(taiwan.html)?.[1] ?? "";
    for (const id of artIds) {
      expect(typeof id).toBe("string");
      expect(registry).toContain(`\n    ${id}:`);
    }
  });

  it("guards the Chishui crossing close-up and hour-level display clock", async () => {
    const siduchishui = HTML_RESOURCES.find((entry) => entry.path === "/region/siduchishui");

    if (!siduchishui) {
      throw new Error("Missing html resource route: /siduchishui");
    }

    const { html } = await siduchishui.loadDocument();
    // 四次渡河（阶段 2/4/7/8）各有独立特写，面板与时钟都挂在同一份 HTML 上
    expect(html).toContain('id="crossing-closeup"');
    expect(html).toContain('id="po-clock"');
    expect(html).toContain("const CROSSINGS={");
    for (const stageKey of ["  2:{", "  4:{", "  7:{", "  8:{"]) {
      expect(html).toContain(stageKey);
    }
    // 时钟按小时推进；特写是纯展示，不得回调 renderStage 或改动地图
    expect(html).toContain("function advanceClockHour(){");
    expect(html).toContain("startClockTicker()");
    const playCloseup = /function playCloseup\(n\)\{([\s\S]*?)\n\}/.exec(html)?.[1] ?? "";
    expect(playCloseup).not.toContain("renderStage");
    expect(html).toContain("maybePlayCloseup(n,instant)");
  });

  it("reuses one document promise across calls so React use() stays stable", () => {
    const [resource] = HTML_RESOURCES;

    if (!resource) {
      throw new Error("Expected at least one html resource");
    }

    expect(resource.loadDocument()).toBe(resource.loadDocument());
  });

  it("loads only the JSON data referenced by the html document", async () => {
    const requested: string[] = [];
    const [resource] = buildHtmlResources(
      {
        "../../../resources/html/one_reference.html": async () =>
          '<title>One</title><script id="ndata" data-resource="one.json"></script>',
        "../../../resources/html/unreferenced.html": async () => "<title>Two</title>",
      },
      {
        "../../../resources/html-resource/one_reference.json": {},
        "../../../resources/html-resource/unreferenced.json": {},
      },
      (dataPath) => {
        requested.push(dataPath);
        return Promise.resolve(`[{"from":"${dataPath}"}]`);
      },
    );

    if (!resource) {
      throw new Error("Expected the referenced html resource to be indexed");
    }

    await expect(resource.loadDocument()).resolves.toEqual(
      expect.objectContaining({
        html: expect.stringContaining('[{"from":"../../../resources/html-data/one.json"}]'),
        title: "One",
      }),
    );
    expect(requested).toEqual(["../../../resources/html-data/one.json"]);
  });

  it("fails the document load when a referenced JSON payload is missing", async () => {
    const [resource] = buildHtmlResources(
      {
        "../../../resources/html/broken.html": async () =>
          '<title>Broken</title><script id="ndata" data-resource="missing.json"></script>',
      },
      { "../../../resources/html-resource/broken.json": {} },
    );

    if (!resource) {
      throw new Error("Expected the broken html resource to be indexed");
    }

    await expect(resource.loadDocument()).rejects.toThrow(
      "Missing html data resource: missing.json",
    );
  });

  it("inlines external JSON data placeholders into html resource documents", () => {
    const html = [
      '<script type="application/json" id="ndata" data-resource="sample.json"></script>',
      "<main>页面内容</main>",
    ].join("\n");

    expect(
      inlineHtmlDataResources(html, {
        "../../../resources/html-data/sample.json": '[{"name":"样例"}]',
      }),
    ).toBe(
      [
        '<script type="application/json" id="ndata">',
        '[{"name":"样例"}]',
        "</script>",
        "<main>页面内容</main>",
      ].join("\n"),
    );
  });

  it("throws when an html data placeholder has no matching JSON resource", () => {
    expect(() =>
      inlineHtmlDataResources(
        '<script type="application/json" id="ndata" data-resource="missing.json"></script>',
        {},
      ),
    ).toThrow("Missing html data resource: missing.json");
  });

  it("filters html files without matching JSON metadata instead of throwing", () => {
    const resources = buildHtmlResources(
      {
        "../../../resources/html/missing_resource.html": async () =>
          "<title>Missing Resource</title>",
        "../../../resources/html/visible_resource.html": async () =>
          "<title>Visible Resource</title>",
      },
      {
        "../../../resources/html-resource/visible_resource.json": {
          homeEntries: [
            {
              description: "可见资源说明",
              icon: "file-text",
              status: "available",
              title: "可见资源",
            },
          ],
        },
      },
    );

    expect(resources).toEqual([
      expect.objectContaining({
        fileName: "visible_resource.html",
        loadDocument: expect.any(Function),
        path: "/visible-resource",
      }),
    ]);
  });

  it("keeps hidden html resources out of home blocks while preserving visible resources and guides", () => {
    expect(htmlResourcesPageResource.homeEntries).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "/culture/intangible-culture-heritage",
          status: "available",
          title: "中华非遗技艺",
        }),
        expect.objectContaining({
          path: "/culture/silk-road",
          status: "available",
          title: "丝绸之路与海疆发展史",
        }),
        expect.objectContaining({
          path: "/region/liberation-war",
          status: "available",
          title: "解放战争沙盘",
        }),
        expect.objectContaining({
          path: "/region/taiwan",
          status: "available",
          title: "台湾史地",
        }),
        expect.objectContaining({
          path: "/region/siduchishui",
          status: "available",
          title: "四渡赤水战役交互沙盘",
        }),
      ]),
    );
    // `showInHome: false` keeps the legacy timeline HTML page out of the home blocks.
    expect(htmlResourcesPageResource.homeEntries).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          title: "朝代浮岛旧版页",
        }),
      ]),
    );
    expect(htmlResourcesPageResource.aboutItems).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          title: "非遗技艺图谱",
        }),
      ]),
    );
    expect(htmlResourcesPageResource.readingGuides).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          title: "对照旧版浮岛",
        }),
      ]),
    );
    expect(htmlResourcesPageResource.readingGuides).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          title: "浏览非遗瑰宝",
        }),
        expect.objectContaining({
          title: "对照丝路演变",
        }),
        expect.objectContaining({
          title: "先看剖面，再读近代",
        }),
      ]),
    );
  });
});
