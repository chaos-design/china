import type { ChronicleEra } from "./types";

/**
 * 参考书目：区分「一手史籍的通行点校本」与「近人研究 / 工具书」。
 *
 * 著录口径：
 * - 一手史籍只写书名、点校者 / 出版者、版次与卷次定位，链接由
 *   `chronicle-references.ts` 提供（直达 ctext / 维基文库的具体卷篇）。
 * - 近人论著写到「作者 + 书名 + 出版者 + 出版年 + 卷册 / 章节」；
 *   凡未能核对原书页码者，locator 明确写「页码待补」，不虚构页码。
 * - status = "pending" 表示版次或页码尚待核校，界面上标「待核」。
 */
export interface BibliographyEntry {
  author: string;
  title: string;
  publisher: string;
  year: string;
  /** 卷册 / 图幅 / 章节 / 页码定位（未核者写「页码待补」）。 */
  locator: string;
  /** 该书支撑的具体内容（疆域 / 政区 / 纪年 / 事件）。 */
  usage: string;
  status: "checked" | "pending";
}

/** 全站通用：疆域底图、纪年、政区制度的基准工具书。 */
export const GENERAL_BIBLIOGRAPHY: readonly BibliographyEntry[] = [
  {
    author: "谭其骧（主编）",
    title: "中国历史地图集（全八册）",
    publisher: "中国地图出版社",
    year: "1982—1988",
    locator: "各册图幅与「图说」；本页示意边界据各朝图幅概化，非实测",
    usage: "疆域范围、政区治所、边界走向的底本",
    status: "checked",
  },
  {
    author: "中华书局编辑部（点校）",
    title: "二十四史（点校本）",
    publisher: "中华书局",
    year: "1959—1977",
    locator: "各史本纪、地理志 / 郡国志 / 地形志、外国传",
    usage: "帝王世系、纪年、政区沿革与四夷关系的一手依据",
    status: "checked",
  },
  {
    author: "方诗铭",
    title: "中国历史纪年表",
    publisher: "上海辞书出版社",
    year: "1980",
    locator: "历代纪年表、年号索引（页码待补）",
    usage: "公元纪年与年号换算、政权起讫校核",
    status: "pending",
  },
  {
    author: "陈垣",
    title: "二十史朔闰表",
    publisher: "中华书局",
    year: "1962",
    locator: "各史朔闰表（页码待补）",
    usage: "月份与朔闰校核；本页月无载者不补造月份",
    status: "checked",
  },
  {
    author: "周振鹤",
    title: "中国地方行政制度史",
    publisher: "上海人民出版社",
    year: "2005",
    locator: "郡县制、州制、道路制、行省制各章（页码待补）",
    usage: "行政区划层级与制度演变的解释框架",
    status: "pending",
  },
  {
    author: "邹逸麟",
    title: "中国历史地理概述",
    publisher: "上海教育出版社",
    year: "2005",
    locator: "疆域、政区、水系、人口各章（页码待补）",
    usage: "历史自然与人文地理的背景校核",
    status: "pending",
  },
  {
    author: "葛剑雄（主编）",
    title: "中国人口史（六卷本）",
    publisher: "复旦大学出版社",
    year: "2000—2002",
    locator: "各卷人口估计与迁移章节（页码待补）",
    usage: "人口规模、移民与民族迁徙的参考（仅作背景，不用于边界）",
    status: "pending",
  },
];

/** 按时代补充的专门研究（只列确有把握的著作，版次未核者标 pending）。 */
export const ERA_BIBLIOGRAPHY: Record<ChronicleEra, readonly BibliographyEntry[]> = {
  "pre-qin": [
    {
      author: "杨宽",
      title: "战国史",
      publisher: "上海人民出版社",
      year: "1998",
      locator: "列国变法、兼并战争各章（页码待补）",
      usage: "战国七雄疆域消长与战争进程",
      status: "pending",
    },
    {
      author: "李学勤",
      title: "东周与秦代文明",
      publisher: "文物出版社",
      year: "1984",
      locator: "东周列国、秦代郡县各章（页码待补）",
      usage: "考古材料与文献互证",
      status: "pending",
    },
  ],
  "qin-han": [
    {
      author: "周振鹤",
      title: "西汉政区地理",
      publisher: "人民出版社",
      year: "1987",
      locator: "郡国沿革各章（页码待补）",
      usage: "西汉郡国、诸侯王国的疆域复原",
      status: "checked",
    },
    {
      author: "田余庆",
      title: "秦汉魏晋史探微",
      publisher: "中华书局",
      year: "2004",
      locator: "秦汉之际、魏晋禅代诸篇（页码待补）",
      usage: "秦亡汉兴、魏晋更替的政治过程",
      status: "pending",
    },
  ],
  "wei-jin": [
    {
      author: "田余庆",
      title: "东晋门阀政治",
      publisher: "北京大学出版社",
      year: "1989",
      locator: "门阀政治各章（页码待补）",
      usage: "东晋政权结构、侨州郡与北伐",
      status: "checked",
    },
    {
      author: "唐长孺",
      title: "魏晋南北朝史论丛",
      publisher: "生活·读书·新知三联书店",
      year: "1955",
      locator: "魏晋南北朝制度与民族诸篇（页码待补）",
      usage: "十六国北朝政权性质与制度",
      status: "pending",
    },
  ],
  "sui-tang": [
    {
      author: "陈寅恪",
      title: "隋唐制度渊源略论稿",
      publisher: "中华书局",
      year: "1963",
      locator: "礼仪、职官、刑律各章（页码待补）",
      usage: "隋唐制度承袭与关陇集团",
      status: "checked",
    },
    {
      author: "严耕望",
      title: "唐代交通图考",
      publisher: "中央研究院历史语言研究所",
      year: "1985—1986",
      locator: "各卷路线与驿程（页码待补）",
      usage: "唐代驿道、军事推进路线与地名定位",
      status: "checked",
    },
  ],
  "song-yuan": [
    {
      author: "韩儒林（主编）",
      title: "元朝史",
      publisher: "人民出版社",
      year: "1986",
      locator: "蒙古兴起、元朝统一各章（页码待补）",
      usage: "蒙古诸汗、元朝行省与灭宋过程",
      status: "checked",
    },
    {
      author: "邓广铭",
      title: "宋史十讲",
      publisher: "中华书局",
      year: "2008",
      locator: "北宋政治、宋金关系各讲（页码待补）",
      usage: "宋辽夏金关系与北宋制度",
      status: "pending",
    },
  ],
  "ming-qing": [
    {
      author: "孟森",
      title: "明史讲义",
      publisher: "中华书局",
      year: "2006",
      locator: "开国、靖难、万历以后各编（页码待补）",
      usage: "明代政治与明末民变背景",
      status: "pending",
    },
    {
      author: "王钟翰（主编）",
      title: "中国民族史",
      publisher: "中国社会科学出版社",
      year: "1994",
      locator: "蒙古、满洲、藏族各编（页码待补）",
      usage: "北方民族政权与清朝藩部体制",
      status: "pending",
    },
  ],
};

/**
 * 明确标注「待考 / 缺失」的条目：这些不是数据缺漏，而是学界本无定论或
 * 史籍无载。界面在对应位置显示「待考」，不用推算数字冒充史实。
 */
export const DATA_CAVEATS: readonly { topic: string; note: string }[] = [
  {
    topic: "夏代及商前期绝对年代",
    note: "据《夏商周断代工程》暂定夏始前 2070、商始前 1600；诸王在位年多为后世推算，异说并存，标注「待考」。",
  },
  {
    topic: "鸣条之战地望",
    note: "有安邑（今山西夏县）、封丘（今河南封丘）等说，未定；地图只标大致方位。",
  },
  {
    topic: "牧野之战兵力",
    note: "《史记》称商军七十万，学界多认为系夸大，本页不引用为确数。",
  },
  {
    topic: "先秦诸王在位月份",
    note: "史籍只纪年不纪月，本页一律不补造月份，时间轴按年推进。",
  },
  {
    topic: "起义军兵力数字",
    note: "仅照录史载口径（如陈胜「戍卒九百人」），不据宣传性数字推算控制面积。",
  },
  {
    topic: "示意边界",
    note: "全部疆域环为据《中国历史地图集》手工概化的示意多边形，不是实测边界；羁縻、朝贡、远征峰值不画为实控。",
  },
];
