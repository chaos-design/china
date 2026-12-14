import { describe, expect, it } from "vitest";

import { CHRONICLE_REFERENCES, referencesFor } from "./chronicle-references";
import { CHRONICLE_PERIODS } from "./registry";

const ALLOWED_HOSTS = new Set(["ctext.org", "zh.wikisource.org"]);

describe("chronicle references", () => {
  it("covers every chronicle period", () => {
    for (const period of CHRONICLE_PERIODS) {
      expect(referencesFor(period.id).length, period.id).toBeGreaterThan(0);
      expect(referencesFor(period.id)).toBe(CHRONICLE_REFERENCES[period.id]);
    }
  });

  it("points every link at a specific chapter/volume page on a trusted host", () => {
    for (const period of CHRONICLE_PERIODS) {
      for (const ref of referencesFor(period.id)) {
        const url = new URL(ref.url);
        expect(url.protocol, ref.url).toBe("https:");
        expect(ALLOWED_HOSTS.has(url.hostname), ref.url).toBe(true);
        expect(ref.title.startsWith("《"), ref.title).toBe(true);
        // ctext 的 /zh、/zhs 是语种入口，不是篇章；书首页同样不合格。
        expect(["/", "/zh", "/zhs"].includes(url.pathname), ref.url).toBe(false);
        if (url.pathname === "/wiki.pl") {
          expect(url.searchParams.get("chapter"), ref.url).toBeTruthy();
        } else {
          expect(url.pathname.split("/").filter(Boolean).length, ref.url).toBeGreaterThanOrEqual(2);
        }
      }
    }
  });

  it("does not repeat a link within one period", () => {
    for (const period of CHRONICLE_PERIODS) {
      const refs = referencesFor(period.id);
      expect(new Set(refs.map((ref) => ref.url)).size).toBe(refs.length);
      expect(new Set(refs.map((ref) => ref.title)).size).toBe(refs.length);
    }
  });

  it("falls back to an empty list for an unknown period", () => {
    expect(referencesFor("not-a-period")).toEqual([]);
  });
});
