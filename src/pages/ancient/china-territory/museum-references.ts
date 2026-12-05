/**
 * 博物馆与数字馆藏参考：按专题/朝代列出可查的馆方数字资源。
 * 优先给具体展览、检索或藏品详情页；只有馆方确实没有稳定内页时才给官网入口，
 * 并在 note 里写明进去后看什么——避免「标题写具体藏品、链接却是首页」的假深链。
 */
export interface MuseumReference {
  title: string;
  /** 对应时期 / 专题标签。 */
  era: string;
  /** 读图注释：该馆该页可核对哪类史实。 */
  note: string;
  url: string;
}

export const MUSEUM_REFERENCES: readonly MuseumReference[] = [
  {
    title: "中国国家博物馆 ·「古代中国」基本陈列",
    era: "远古 — 明清",
    note: "常设通史陈列介绍：按王朝更替分十个展厅，可逐期对照沙盘上的都城、核心区与代表文物。",
    url: "https://www.chnmuseum.cn/zl/zzzc/201812/t20181220_32172.shtml",
  },
  {
    title: "中国国家博物馆 · Ancient China（英文策展说明）",
    era: "远古 — 明清",
    note: "馆方英文页把陈列分为八个时段并逐段说明，适合核对「考古实物与传世文献如何对位」的口径。",
    url: "https://en.chnmuseum.cn/exhibition/exhibition_series/permanentexhibitions/201911/t20191127_174983.html",
  },
  {
    title: "中国国家博物馆 · 百年国博「古代中国」专题",
    era: "夏商周 — 明清",
    note: "馆庆专题页按远古、夏商周、春秋战国等分期展示陈列脉络，用于回看各朝代分期的展陈依据。",
    url: "https://www.chnmuseum.cn/Portals/0/web/zt/100n/gqzc.html",
  },
  {
    title: "上海博物馆 · 数字文物库",
    era: "全时段",
    note: "可按青铜、甲骨、陶瓷、玉器、玺印等门类逐件检索，带年代与出土地字段，是核对器物年代最常用的馆方库。",
    url: "https://www.shanghaimuseum.net/mu/frontend/pg/collection/index",
  },
  {
    title: "上海博物馆 · 青铜器检索结果",
    era: "夏商周",
    note: "直接落到「青铜」关键词的藏品检索页，可按详细年代、地点字段筛选；商周疆域内的方国青铜器可据此核。",
    url: "https://www.shanghaimuseum.net/mu/frontend/pg/collection/antique?keywords=%E9%9D%92%E9%93%9C",
  },
  {
    title: "上海博物馆 · 陶瓷器检索结果",
    era: "汉 — 清",
    note: "「陶瓷」关键词检索页，窑口与纪年信息可用来交叉验证各朝核心区的手工业分布。",
    url: "https://www.shanghaimuseum.net/mu/frontend/pg/collection/antique?keywords=%E9%99%B6%E7%93%B7",
  },
  {
    title: "陕西历史博物馆 · 文明摇篮",
    era: "史前 — 夏商",
    note: "馆方常设展分馆之一，展示早期中国的文明起源与早期国家形成，对应沙盘中夏商之前的阶段。",
    url: "https://www.sxhm.com/cradle_civilization.html",
  },
  {
    title: "陕西历史博物馆 · 赫赫宗周",
    era: "西周",
    note: "周人兴起与宗法分封专题展，核对西周镐京、分封诸侯与关中核心区的实物依据。",
    url: "https://www.sxhm.com/hhzz.html",
  },
  {
    title: "陕西历史博物馆 · 东方帝国",
    era: "秦 — 汉",
    note: "秦汉帝国专题展，对应秦统一、郡县制与汉长安；可核对疆域核心区与帝陵制度。",
    url: "https://www.sxhm.com/eastern_empire.html",
  },
  {
    title: "陕西历史博物馆 · 盛唐气象",
    era: "唐",
    note: "唐代专题展（含何家村窖藏、唐墓壁画方向），核对长安城、羁縻州府与盛世疆域的物质文化。",
    url: "https://www.sxhm.com/special_tang.html",
  },
  {
    title: "陕西历史博物馆 · 线上展览",
    era: "全时段",
    note: "馆方线上展厅入口，可按专题进入具体展陈，补足线下分馆之外的临时展与数字复原。",
    url: "https://www.sxhm.com/online.html",
  },
  {
    title: "河南博物院 · 常设展览",
    era: "夏商周 — 汉唐",
    note: "馆方常设陈列页，中原夏商周青铜与汉唐文物集中地，可对照二里头、殷墟与洛阳/开封的建都序列。",
    url: "https://www.chnmus.net/ch/exhibitions/permanent/index.html",
  },
  {
    title: "河南博物院 · 藏品检索",
    era: "全时段",
    note: "按器物逐件检索的馆方入口，配合镇院之宝核对中原王朝的礼器与纪年。",
    url: "https://www.chnmus.net/ch/search/index.html",
  },
  {
    title: "秦始皇帝陵博物院 · 馆方官网",
    era: "秦 — 西汉",
    note: "该馆未公开稳定的藏品明细深链，故仅给官网入口：兵马俑与秦始皇陵园考古相关实物在此发布。",
    url: "https://www.bmy.com.cn/",
  },
  {
    title: "三星堆博物馆 · 馆方官网",
    era: "商周（古蜀）",
    note: "古蜀文明专题馆入口，用来对照商周时期长江上游的独立文化系统，避免把中原王朝疆域直接套到蜀地。",
    url: "https://www.sxd.cn/",
  },
  {
    title: "台北故宫 · 典藏新选",
    era: "唐 — 清",
    note: "器物、书画、织品精选页，逐件给出时代与尺寸；宋元明清的宫廷收藏可在此核对器物学口径。",
    url: "https://digitalarchive.npm.gov.tw/Collection/Featured",
  },
  {
    title: "台北故宫 · 开放数据：春秋 窃曲纹匜",
    era: "春秋（前 770 — 前 476）",
    note: "具体藏品详情页：含统一编号、分类、时代、长宽高与说明，示范如何从器物反查春秋时期的礼制与地域。",
    url: "https://digitalarchive.npm.gov.tw/opendata/Pub/Detail/3262?dep=U&mode=full",
  },
  {
    title: "台北故宫 · 开放数据目录",
    era: "全时段",
    note: "开放图像与元数据总目录，可按分类筛选并下载；用于核对清宫旧藏的流传与著录，而非二手转述。",
    url: "https://digitalarchive.npm.gov.tw/opendata/",
  },
  {
    title: "台北故宫 · 精选赏析",
    era: "北魏 — 清",
    note: "图文赏析专题（如唐颜真卿《祭侄文稿》、北魏太和元年佛像），按朝代给出作品背景，可对照礼制与制度条目。",
    url: "https://theme.npm.edu.tw/selection/",
  },
  {
    title: "中国国家图书馆 · 馆藏一览",
    era: "全时段",
    note: "馆方馆藏资源页，含古籍与数字资源入口；地方志中的沿革、山川、城郭条目可用来核对府州治所。",
    url: "https://www.nlc.cn/web/dzzn/guotuziyuan/index.shtml",
  },
];
