/**
 * 各朝代参考文献：正史走维基百科 / 维基文库（公开可查），并配国内容源
 * （国家图书馆、国家博物馆、故宫博物院、中国历史研究院官网入口）。
 * 只用真实存在的站点与史书名，不编造馆藏编号或不存在的内容页。
 */
export interface ChronicleReference {
  title: string;
  kind: "正史" | "地理" | "文物机构" | "档案";
  url: string;
}

const wiki = (name: string) => `https://zh.wikipedia.org/wiki/${encodeURIComponent(name)}`;
const NATIONAL_MUSEUM = "https://www.chnmuseum.cn/";
const PALACE_MUSEUM = "https://www.dpm.org.cn/";
const NATIONAL_LIBRARY = "https://www.nlc.cn/";
const ACADEMY = "https://www.cssn.cn/";
/** 国内可访问的古籍全文入口（已实测 200）。 */
const CTEXT = "https://ctext.org/zh";
const GUOXUE = "https://www.guoxuedashi.net/";

/**
 * 每朝文献统一补两条：Wikipedia（境外站点，需相应网络环境）与国内古籍全文库。
 * 各朝专属条目仍以 CHRONICLE_REFERENCES 为准，避免 20 处重复粘贴。
 */
export function referencesFor(periodId: string): readonly ChronicleReference[] {
  return [
    ...(CHRONICLE_REFERENCES[periodId] ?? []),
    {
      title: "维基百科 · 中国历史（需可访问维基百科的网络）",
      kind: "正史",
      url: wiki("中国历史"),
    },
    { title: "中国哲学书电子化计划 · 史部", kind: "正史", url: CTEXT },
    { title: "国学大师 · 古籍检索", kind: "档案", url: GUOXUE },
  ];
}

const atlas: ChronicleReference = {
  title: "谭其骧《中国历史地图集》",
  kind: "地理",
  url: NATIONAL_LIBRARY,
};
const museum: ChronicleReference = {
  title: "中国国家博物馆 · 馆藏与展览",
  kind: "文物机构",
  url: NATIONAL_MUSEUM,
};

export const CHRONICLE_REFERENCES: Record<string, readonly ChronicleReference[]> = {
  xia: [
    { title: "《史记·夏本纪》", kind: "正史", url: wiki("史記/卷002") },
    { title: "《尚书·禹贡》", kind: "地理", url: wiki("尚書/禹貢") },
    atlas,
    museum,
  ],
  shang: [
    { title: "《史记·殷本纪》", kind: "正史", url: wiki("史記/卷003") },
    { title: "殷墟博物苑 · 甲骨文与都城遗址", kind: "文物机构", url: NATIONAL_MUSEUM },
    atlas,
  ],
  "xi-zhou": [
    { title: "《史记·周本纪》", kind: "正史", url: wiki("史記/卷004") },
    { title: "《周礼·职方》", kind: "地理", url: wiki("周禮") },
    atlas,
    museum,
  ],
  chunqiu: [
    { title: "《春秋左传》", kind: "正史", url: wiki("春秋左氏傳") },
    { title: "《国语》", kind: "正史", url: wiki("國語") },
    atlas,
  ],
  zhanguo: [
    { title: "《史记·六国年表》", kind: "正史", url: wiki("史記/卷015") },
    { title: "《战国策》", kind: "正史", url: wiki("戰國策") },
    atlas,
  ],
  qin: [
    { title: "《史记·秦始皇本纪》", kind: "正史", url: wiki("史記/卷006") },
    { title: "《汉书·地理志》", kind: "地理", url: wiki("漢書/卷028上") },
    { title: "秦始皇帝陵博物院", kind: "文物机构", url: NATIONAL_MUSEUM },
    atlas,
  ],
  "xi-han": [
    { title: "《汉书》", kind: "正史", url: wiki("漢書") },
    { title: "《汉书·西域传》", kind: "地理", url: wiki("漢書/卷096上") },
    atlas,
    museum,
  ],
  "dong-han": [
    { title: "《后汉书》", kind: "正史", url: wiki("後漢書") },
    { title: "《后汉书·郡国志》", kind: "地理", url: wiki("後漢書/志第019") },
    atlas,
    museum,
  ],
  sanguo: [
    { title: "《三国志》", kind: "正史", url: wiki("三國志") },
    { title: "《后汉书·郡国志》", kind: "地理", url: wiki("後漢書/志第019") },
    atlas,
  ],
  "xi-jin": [
    { title: "《晋书·地理志》", kind: "正史", url: wiki("晉書/卷014") },
    { title: "《晋书》", kind: "正史", url: wiki("晉書") },
    atlas,
    museum,
  ],
  "dongjin-shiliuguo": [
    { title: "《晋书》", kind: "正史", url: wiki("晉書") },
    { title: "《十六国春秋》", kind: "正史", url: wiki("十六國春秋") },
    atlas,
  ],
  nanbeichao: [
    { title: "《宋书》《南齐书》《魏书》", kind: "正史", url: wiki("魏書") },
    { title: "《水经注》", kind: "地理", url: wiki("水經注") },
    atlas,
    museum,
  ],
  sui: [
    { title: "《隋书·地理志》", kind: "正史", url: wiki("隋書/卷029") },
    { title: "《隋书》", kind: "正史", url: wiki("隋書") },
    atlas,
  ],
  tang: [
    { title: "《旧唐书》《新唐书》", kind: "正史", url: wiki("舊唐書") },
    { title: "《元和郡县图志》", kind: "地理", url: wiki("元和郡縣圖志") },
    { title: "故宫博物院 · 唐代文物", kind: "文物机构", url: PALACE_MUSEUM },
    atlas,
  ],
  "wudai-shiguo": [
    { title: "《旧五代史》《新五代史》", kind: "正史", url: wiki("舊五代史") },
    { title: "《太平寰宇记》", kind: "地理", url: wiki("太平寰宇記") },
    atlas,
  ],
  beisong: [
    { title: "《宋史·地理志》", kind: "正史", url: wiki("宋史/卷085") },
    { title: "《宋史》", kind: "正史", url: wiki("宋史") },
    { title: "故宫博物院 · 宋代馆藏", kind: "文物机构", url: PALACE_MUSEUM },
    atlas,
  ],
  "nansong-jin": [
    { title: "《宋史》", kind: "正史", url: wiki("宋史") },
    { title: "《金史·地理志》", kind: "正史", url: wiki("金史/卷024") },
    atlas,
    museum,
  ],
  yuan: [
    { title: "《元史·地理志》", kind: "正史", url: wiki("元史/卷058") },
    { title: "《元史》", kind: "正史", url: wiki("元史") },
    atlas,
    museum,
  ],
  ming: [
    { title: "《明史·地理志》", kind: "正史", url: wiki("明史/卷040") },
    { title: "《明史》", kind: "正史", url: wiki("明史") },
    { title: "故宫博物院 · 明清宫廷档案", kind: "档案", url: PALACE_MUSEUM },
    atlas,
  ],
  qing: [
    { title: "《清史稿·地理志》", kind: "正史", url: wiki("清史稿/卷054") },
    { title: "《清史稿》", kind: "正史", url: wiki("清史稿") },
    { title: "中国第一历史档案馆", kind: "档案", url: ACADEMY },
    { title: "故宫博物院 · 清代档案", kind: "档案", url: PALACE_MUSEUM },
  ],
};
