/**
 * 各朝文献：每条链接都直达**对应篇章 / 卷次的原文页**，不指向书首页、机构首页或检索页。
 * 两个来源：中国哲学书电子化计划（ctext，简体全文）与维基文库（原文录入）。
 * 卷次写法按各站实际页面命名（同书异站位数不一，如 明史/卷40、新唐書/卷038），
 * 切勿按规律推写——推写出来的卷号会 404，正是旧版链接失准的原因。
 */
export interface ChronicleReference {
  title: string;
  kind: "正史" | "别史" | "地理" | "方志";
  url: string;
}

/** ctext 的简体全文页；路径须是具体篇章，不用 `zh` / `zhs` 这类站点入口。 */
const ctext = (path: string) => `https://ctext.org/${path}`;
/** 维基文库卷次页；书与卷分别编码，保留路径分隔符。 */
const ws = (book: string, chapter: string) =>
  `https://zh.wikisource.org/wiki/${encodeURIComponent(book)}/${encodeURIComponent(chapter)}`;

/** 每朝文献只取 CHRONICLE_REFERENCES；不再追加通用首页链接（那类链接无法直达内容）。 */
export function referencesFor(periodId: string): readonly ChronicleReference[] {
  return CHRONICLE_REFERENCES[periodId] ?? [];
}

export const CHRONICLE_REFERENCES: Record<string, readonly ChronicleReference[]> = {
  xia: [
    { title: "《史记·夏本纪》", kind: "正史", url: ctext("shiji/xia-ben-ji/zhs") },
    { title: "《尚书·禹贡》", kind: "地理", url: ctext("shang-shu/tribute-of-yu/zhs") },
    { title: "《史记·卷二·夏本纪》", kind: "正史", url: ws("史記", "卷002") },
  ],
  shang: [
    { title: "《史记·殷本纪》", kind: "正史", url: ctext("shiji/yin-ben-ji/zhs") },
    { title: "《史记·卷三·殷本纪》", kind: "正史", url: ws("史記", "卷003") },
  ],
  "xi-zhou": [
    { title: "《史记·周本纪》", kind: "正史", url: ctext("shiji/zhou-ben-ji/zhs") },
    { title: "《周礼·夏官·职方氏》", kind: "地理", url: ws("周禮", "夏官司馬") },
  ],
  chunqiu: [
    { title: "《春秋左传》全文", kind: "别史", url: ctext("chun-qiu-zuo-zhuan/zhs") },
    { title: "《国语》全文", kind: "别史", url: ctext("guo-yu/zhs") },
  ],
  zhanguo: [
    { title: "《战国策》全文", kind: "别史", url: ctext("zhan-guo-ce/zhs") },
    { title: "《史记·卷十五·六国年表》", kind: "正史", url: ws("史記", "卷015") },
  ],
  qin: [
    { title: "《史记·秦始皇本纪》", kind: "正史", url: ctext("shiji/qin-shi-huang-ben-ji/zhs") },
    { title: "《史记·卷六·秦始皇本纪》", kind: "正史", url: ws("史記", "卷006") },
    { title: "《汉书·地理志》", kind: "地理", url: ctext("han-shu/di-li-zhi/zhs") },
  ],
  "xi-han": [
    { title: "《汉书·地理志》", kind: "地理", url: ctext("han-shu/di-li-zhi/zhs") },
    { title: "《汉书·西域传》", kind: "地理", url: ctext("han-shu/xi-yu-zhuan/zhs") },
    { title: "《汉书·卷九十六上·西域传》", kind: "地理", url: ws("漢書", "卷096上") },
  ],
  "dong-han": [
    { title: "《后汉书·卷一百九·郡国志》", kind: "地理", url: ws("後漢書", "卷109") },
    { title: "《后汉书·郡国二》", kind: "地理", url: ctext("hou-han-shu/jun-guo-er/zh") },
  ],
  sanguo: [
    { title: "《三国志·魏书一》", kind: "正史", url: ctext("sanguozhi/1/zhs") },
    { title: "《后汉书·郡国三》", kind: "地理", url: ctext("hou-han-shu/jun-guo-san/zh") },
  ],
  "xi-jin": [
    { title: "《晋书·卷十四·地理上》", kind: "地理", url: ws("晉書", "卷014") },
    { title: "《晋书·志第四·地理上》", kind: "地理", url: ctext("wiki.pl?chapter=255979&if=gb") },
  ],
  "dongjin-shiliuguo": [
    { title: "《十六国春秋·卷一》", kind: "别史", url: ws("十六國春秋", "卷01") },
    { title: "《晋书·卷十四·地理上》", kind: "地理", url: ws("晉書", "卷014") },
  ],
  nanbeichao: [
    { title: "《魏书·卷一百六上·地形志》", kind: "地理", url: ws("魏書", "卷106上") },
    { title: "《水经注·卷一·河水》", kind: "地理", url: ctext("shui-jing-zhu/1/zh") },
  ],
  sui: [
    { title: "《隋书·卷二十九·地理志》", kind: "地理", url: ws("隋書", "卷29") },
    { title: "《隋书·卷三十·地理志》", kind: "地理", url: ws("隋書", "卷30") },
  ],
  tang: [
    { title: "《旧唐书·卷三十八·地理一》", kind: "地理", url: ws("舊唐書", "卷38") },
    { title: "《新唐书·卷三十八·地理二》", kind: "地理", url: ws("新唐書", "卷038") },
    { title: "《元和郡县图志·卷一·关内道》", kind: "方志", url: ws("元和郡縣圖志", "卷01") },
  ],
  "wudai-shiguo": [
    { title: "《旧五代史·卷一百五十·郡县志》", kind: "地理", url: ws("舊五代史", "卷150") },
    { title: "《新五代史·卷一·梁本纪》", kind: "正史", url: ws("新五代史", "卷01") },
  ],
  beisong: [
    { title: "《宋史·卷八十五·地理志》", kind: "地理", url: ws("宋史", "卷085") },
    { title: "《太平寰宇记·卷二十四》", kind: "方志", url: ws("太平寰宇記", "卷024") },
  ],
  "nansong-jin": [
    { title: "《金史·卷二十四·地理上》", kind: "地理", url: ws("金史", "卷24") },
    { title: "《宋史·卷八十五·地理志》", kind: "地理", url: ws("宋史", "卷085") },
  ],
  yuan: [{ title: "《元史·卷五十八·地理志》", kind: "地理", url: ws("元史", "卷058") }],
  ming: [{ title: "《明史·卷四十·地理一》", kind: "地理", url: ws("明史", "卷40") }],
  qing: [
    { title: "《清史稿·卷五十四·地理一》", kind: "地理", url: ws("清史稿", "卷54") },
    {
      title: "《清史稿·志三十一·地理三·吉林》",
      kind: "地理",
      url: ctext("wiki.pl?chapter=877765&if=gb"),
    },
  ],
};
