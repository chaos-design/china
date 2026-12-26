import { describe, expect, it } from "vitest";

import { MUSEUM_REFERENCES } from "./museum-references";

const ALLOWED_HOSTS = new Set([
  "chnmuseum.cn",
  "en.chnmuseum.cn",
  "www.chnmuseum.cn",
  "shanghaimuseum.net",
  "www.shanghaimuseum.net",
  "sxhm.com",
  "www.sxhm.com",
  "chnmus.net",
  "www.chnmus.net",
  "bmy.com.cn",
  "www.bmy.com.cn",
  "sxd.cn",
  "www.sxd.cn",
  "digitalarchive.npm.gov.tw",
  "theme.npm.edu.tw",
  "nlc.cn",
  "www.nlc.cn",
]);

describe("museum references", () => {
  it("keeps every museum link specific, detailed and uniquely addressed", () => {
    expect(MUSEUM_REFERENCES.length).toBeGreaterThanOrEqual(10);
    expect(new Set(MUSEUM_REFERENCES.map((ref) => ref.url)).size).toBe(MUSEUM_REFERENCES.length);
    for (const ref of MUSEUM_REFERENCES) {
      expect(ref.title, ref.url).toBeTruthy();
      expect(ref.era, ref.url).toBeTruthy();
      expect(ref.note.length, ref.url).toBeGreaterThan(10);
      const url = new URL(ref.url);
      expect(url.protocol, ref.url).toBe("https:");
      expect(ALLOWED_HOSTS.has(url.hostname), ref.url).toBe(true);
    }
  });
});
