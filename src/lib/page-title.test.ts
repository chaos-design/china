import { describe, expect, it } from "vitest";

import { pageTitleForPath, SITE_TITLE, setDocumentTitle } from "./page-title";

describe("pageTitleForPath", () => {
  it("首页与主要路由各有独立标题", () => {
    expect(pageTitleForPath("/")).toContain("水墨编年");
    expect(pageTitleForPath("/history/timeline")).toContain("时间长河");
    expect(pageTitleForPath("/history/policies")).toContain("政策全览");
    expect(pageTitleForPath("/military/sunzi-bingfa")).toContain("孙子兵法沙盘");
    for (const title of [
      pageTitleForPath("/"),
      pageTitleForPath("/history/timeline"),
      pageTitleForPath("/military/sunzi-bingfa"),
    ]) {
      expect(title).toContain(SITE_TITLE);
    }
  });

  it("同系列子路由归并到一个专题标题", () => {
    expect(pageTitleForPath("/history/institutions/rites")).toBe(
      pageTitleForPath("/history/institutions/taxation"),
    );
    expect(pageTitleForPath("/history/imperial-exam/dynasties")).toContain("科举与仕途");
    expect(pageTitleForPath("/territory/atlas/migration")).toContain("民族迁徙");
  });

  it("疆域编年两路由各有独立标题，不再落到 404", () => {
    expect(pageTitleForPath("/territory/chronicle")).toContain("历代疆域编年");
    expect(pageTitleForPath("/territory/sources")).toContain("历代文献来源");
    expect(pageTitleForPath("/territory/chronicle")).not.toContain("页面未找到");
    expect(pageTitleForPath("/territory/sources")).not.toContain("页面未找到");
  });

  it("HTML 资源用 metadata 标题，未知路径落到 404", () => {
    expect(pageTitleForPath("/region/taiwan", "台湾五十年")).toContain("台湾五十年");
    expect(pageTitleForPath("/not-a-page")).toContain("页面未找到");
  });
});

describe("setDocumentTitle", () => {
  it("写入标签标题", () => {
    setDocumentTitle("测试标题 · 中国古代全览");
    expect(document.title).toBe("测试标题 · 中国古代全览");
  });
});
