import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const publicRoot = join(process.cwd(), "public");
const llmsTxtPath = join(publicRoot, "llms.txt");
const SITE_URL = "https://china.chaosmic.cn/";

/** llms.txt 里引用图片资源时用的目录 glob，例如 `/imperial-exam/*.jpg`。 */
const ASSET_DIR_GLOB =
  /(\/(?:home-screenshots|imperial-exam|heritage|taiwan|territory-chronicle|four-great-inventions))\/\*\.jpg/g;

describe("llms.txt（大模型站点信息文件）", () => {
  const content = () => readFileSync(llmsTxtPath, "utf8");

  it("ships the file at the site root via public/", () => {
    expect(existsSync(llmsTxtPath)).toBe(true);
    expect(content().trim().length).toBeGreaterThan(0);
  });

  it("is markdown that identifies the site and its public URL", () => {
    const text = content();
    expect(text.startsWith("# ")).toBe(true);
    expect(text).toContain(SITE_URL);
  });

  it("lists the live routes as fetchable content anchors", () => {
    const base = SITE_URL.replace("https://", "").replace(/\/$/, "");
    const text = content();
    for (const route of [
      "/history/timeline",
      "/history/policies",
      "/territory/atlas",
      "/history/officials/grades",
      "/history/institutions",
      "/history/imperial-exam",
      "/military/sunzi-bingfa",
      "/military/ban-chao-journey",
      "/territory/territory-chronicle",
      "/territory/territory-sources",
      "/culture/intangible-culture-heritage",
      "/culture/silk-road",
      "/region/taiwan",
      "/region/liberation-war",
      "/region/siduchishui",
      "/culture/zhenghe",
      "/culture/four-great-inventions",
    ]) {
      expect(text).toContain(`${base}${route}`);
    }
  });

  it("points image resources at directories that exist under public/", () => {
    const text = content();
    const dirs = [...text.matchAll(ASSET_DIR_GLOB)].map((m) => m[1]);
    expect(dirs.length).toBeGreaterThan(0);
    const seen = new Set(dirs);
    for (const dir of seen) {
      const files = readdirSync(join(publicRoot, dir.slice(1)));
      expect(files.length, `${dir} 目录为空，llms.txt 却承诺了图片资源`).toBeGreaterThan(0);
      expect(
        files.some((file) => file.endsWith(".jpg")),
        `${dir} 目录没有 .jpg 文件`,
      ).toBe(true);
    }
  });
});
