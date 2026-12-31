/**
 * 历代疆域编年数据契约。
 *
 * 全站口径：本页所有历史边界都是**示意多边形**——按谭其骧《中国历史地图集》
 * 与正史记载手工概化，不是实测边界；覆盖到「经常控制 / 长期驻官」的范围，
 * 不得把羁縻、朝贡、远征峰值画成实控领土（羁縻范围用 looseTerritory 虚线表达）。
 * 每一期、每一个战争条目都必须携带出处。
 */

/** 经纬度元组 [经度, 纬度]。本页所有几何直接落在 Leaflet 的 Web 墨卡托坐标系上。 */
export type LngLat = readonly [number, number];

/** 时代分组（左侧编年目录与时间轴刻度的着色单位）。 */
export type ChronicleEra =
  | "pre-qin"
  | "qin-han"
  | "wei-jin"
  | "sui-tang"
  | "song-yuan"
  | "ming-qing";

export const ERA_LABELS: Record<ChronicleEra, string> = {
  "pre-qin": "先秦",
  "qin-han": "秦汉",
  "wei-jin": "魏晋南北朝",
  "sui-tang": "隋唐",
  "song-yuan": "宋元",
  "ming-qing": "明清",
};

/** 时代主色（底部进度条 / 速报标签 / 菜单分组共用）。 */
export const ERA_COLORS: Record<ChronicleEra, string> = {
  "pre-qin": "#c98a4b",
  "qin-han": "#cf5b45",
  "wei-jin": "#8f5fbf",
  "sui-tang": "#d8a23c",
  "song-yuan": "#4f9cf9",
  "ming-qing": "#6faf8f",
};

/** 政权的都城点。 */
export interface PolityCapital {
  /** 都邑名（历史名，如「镐京」）。 */
  name: string;
  ll: LngLat;
  /** main = 主都；secondary = 陪都 / 东都 / 行都。 */
  kind: "main" | "secondary";
  /** 一句话说明（如「周室东都，平王东迁后为王畿」）。 */
  note?: string;
  /**
   * 设置 / 建成名份的年份（缺省 = 全期存在）：有些都城是期中才升格或建成的
   * （如辽中京大定府 1007 落成、西夏兴庆府 1033 升格），期初不该出现 ★ 标。
   */
  sinceYear?: number;
}

/** 政权疆域内的重要城市（经济 / 军事 / 文化重镇，区别于都城与政区治所）。 */
export interface PolityCity {
  name: string;
  ll: LngLat;
  /** 一句话说明（地位 / 事件关联），可缺省。 */
  note?: string;
}

/** 战役推进阶段（特殊战争的小窗叙事：按时间列出的推进节点）。 */
export interface WarPhase {
  /** 阶段时间表述（如「755 十一月」）。 */
  year: string;
  /** 该阶段发生了什么（一句话）。 */
  text: string;
}

/**
 * 疆域控制变更：某年某月，一个政权被另一个政权吞并，其疆域整体转归接管方。
 * 时间轴上按月份生效——这是「疆域随年份变化」的主模型：被吞并的政权从
 * 该月起不再单独绘制，其疆域环以接管方颜色继续显示（虚线保留旧界）。
 * 没有接管方（by = null）表示该政权退出图面、疆域不再计入任何一方。
 */
export interface ControlChange {
  year: number;
  /** 月份（1–12），缺省按 1 月处理。 */
  month?: number;
  /** 接管方政权 id；null = 无人接管。 */
  by: string | null;
  /** 被吞并的政权 id。 */
  absorbed: string;
  /** 编年体一句话（进入右侧速报与时间轴提示）。 */
  note: string;
}

/**
 * 城市控制变更：某年某月，一座城（含都城）易主。城市标注随当前控制方
 * 换色，并在右侧「编年速报」里高亮；疆域大环由 ControlChange 负责，
 * 这里只处理城级归属（避免同一座城同时挂在两个政权名下）。
 */
export interface CityChange {
  year: number;
  month?: number;
  /** 城市名（必须能在本期的 capitals / cities 里找到）。 */
  city: string;
  /** 新城主政权 id；null = 失守 / 废弃。 */
  by: string | null;
  note: string;
}

/**
 * 疆域演变阶段：把「一个政权一整块静态极盛图」拆成按时间推进的阶段环。
 *
 * 阶段按 since(含) → until(含) 排序，当前月落在哪个阶段就画哪个环；没有
 * 阶段覆盖的月份回落到 polity.territory。这样「从小到大、鼎盛、收缩」
 * 成为同一条连续时间轴上的几何变化，而不是整块环的透明度渐变。
 * phase 是读图提示（rise/peak/decline），不是史实定论。
 */
export interface TerritoryStage {
  id: string;
  /** 阶段示意环（闭合，≥3 顶点），据谭其骧《中国历史地图集》概化。 */
  ring: readonly LngLat[];
  /** 生效起年（含）。 */
  sinceYear: number;
  sinceMonth?: number;
  /** 失效止年（含）；缺省 = 一直有效到下一阶段 / 期终。 */
  untilYear?: number;
  untilMonth?: number;
  /** 一句话说明（tooltip / 编年速报）。 */
  note: string;
  /** 「先战斗后吞并」：关联触发本阶段变更的战争 id。 */
  warId?: string;
  /** 阶段性质（仅用于读图着色与提示）。 */
  phase?: "rise" | "peak" | "decline";
}

/**
 * 疆域区域：把政权本期最大示意疆域切成若干历史区域，按取得 / 失去年份
 * 逐块并集或移除。这样时间轴早段只画当时真正保有的区域，而不是一上来
 * 就摊开极盛版图；`clip` 是对 `polity.territory` 的矩形裁剪窗。
 */
export interface TerritoryRegion {
  id: string;
  /** 区域名（关中 / 河西 / 岭南…）。 */
  name: string;
  /** 裁剪窗 [西, 南, 东, 北]，与本政权最大示意疆域求交（有 ring 时即 ring 的包围盒）。 */
  clip: readonly [number, number, number, number];
  /**
   * 区域多边形（闭合）：给出时取代矩形窗，与本政权最大示意疆域求交。失去邻区后
   * 裸露出来的边界因此沿山川走势，而不是一条笔直的矩形边；相邻区域可以互相
   * 多伸进去一截——并集后内部接缝不露，只有外侧边界留痕。
   */
  ring?: readonly LngLat[];
  sinceYear: number;
  sinceMonth?: number;
  /** 失去年份（含）；缺省 = 保持到期末。 */
  untilYear?: number;
  untilMonth?: number;
  /** 取得该区域的由来（一句话，带出处口径）。 */
  note: string;
  /** 失去该区域的由来（缺省沿用 note）。 */
  untilNote?: string;
  /** 关联战争 id。 */
  warId?: string;
}

/**
 * 战争造成的局部疆域增减（按月份生效，与政权级吞并互补）。
 *
 * stages 存在时，patch 不再是「单月一次性贴一个疤」：按月份依次选用
 * stages 里最后一条 <= 当前的环，把「打仗 → 蚕食 → 割让/吞并」拆成
 * 多个中间态；until 之后 patch 自动失效（如起义军占领后又被平叛收复）。
 */
export interface TerritoryPatch {
  id: string;
  year: number;
  month?: number;
  /** 失去该区域的政权 id。 */
  fromPolityId: string;
  /** 接管方 id；null = 退出图面（以虚线旧疆保留）。 */
  toPolityId: string | null;
  /** 外部势力名（如「匈奴」「安史」），不要求是本期 polity。 */
  fromName?: string;
  /** 局部示意环（闭合，≥3 顶点）。无 stages 时使用本环。 */
  ring: readonly LngLat[];
  /** 渐进阶段（按月份选用当前环）。 */
  stages?: readonly {
    year: number;
    month?: number;
    ring: readonly LngLat[];
    note?: string;
  }[];
  /** 失效止年（含）；缺省 = 一直有效。 */
  untilYear?: number;
  untilMonth?: number;
  /** 关联战争 id（与战役小窗 / 编年关联）。 */
  warId?: string;
  note: string;
}

/**
 * 局部控制区：飞地 / 争夺区 / **起义军与割据势力的地盘**。
 *
 * ring 是单一示意环；ringStages 让同一块地盘按时间从小到大、再随平叛
 * 收缩。changes 表达归属迁移（含「平叛后归原主」「无人控制」）。两者
 * 叠加即可叙述「起义 → 攻城略地 → 鼎盛 → 败亡」的完整过程，而不是一
 * 上来就画最大疆域。
 */
export interface ControlZone {
  id: string;
  name: string;
  ring: readonly LngLat[];
  /** 地盘范围的阶段演变（按月份选最后一个 <= 当前的环）。 */
  ringStages?: readonly {
    year: number;
    month?: number;
    ring: readonly LngLat[];
    note?: string;
  }[];
  /** 逐区域夺取 / 丢失（优先于 ringStages）：把最大地盘切块，按年月并集。 */
  regions?: readonly TerritoryRegion[];
  /** 初始控制方。 */
  polityId: string;
  /** 控制权变更（按时间顺序）。 */
  changes?: readonly {
    year: number;
    month?: number;
    /** 新控制方；null = 无人控制。 */
    by: string | null;
    note?: string;
  }[];
  /** 势力性质（读图着色与提示）。 */
  kind?: "uprising" | "regional" | "fringe";
  /**
   * 势力自有颜色（读图填充/描边/标注优先于 kind 默认色）。
   * 同期并立的多个割据势力（如元末 西吴·陈汉·东吴）靠它区分，缺省回落到
   * 「起义=朱 / 割据=紫」的 kind 默认。
   */
  color?: string;
  /** 生效起年（含）；缺省全期有效（起义未爆发前不出现）。 */
  sinceYear?: number;
  sinceMonth?: number;
  /** 失效止年（含）；缺省全期有效。 */
  untilYear?: number;
  untilMonth?: number;
  note: string;
}

/**
 * 君主称号类别：统一王朝多称皇帝，草原政权称可汗 / 大汗，
 * 吐蕃称赞普，割据政权称王，另有摄政、首领等。仅用于标签与图例，
 * 不作政治定性。缺省按「皇帝」显示。
 */
export type MonarchKind = "emperor" | "khan" | "khagan" | "king" | "tsenpo" | "regent" | "leader";

/** 当期在位的君主（月粒度以 startYear/endYear 归属，月份缺省按全年）。 */
export interface PeriodMonarch {
  name: string;
  /** 庙号 / 谥号 / 身份（如「唐太宗」「后主」「摄政王」）。 */
  title: string;
  /** 所属政权 id（分裂期用于按政权色标记；统一王朝可省略）。 */
  polityId?: string;
  /** 称号类别（大汗 / 可汗 / 赞普 / 国王 / 摄政…）。 */
  kind?: MonarchKind;
  /** 年号（有明确记载时填写，无则留空，不补造）。 */
  reignTitle?: string;
  startYear: number;
  endYear: number;
  startMonth?: number;
  endMonth?: number;
  /** 一句施政要点（与暴乱 / 发明互为背景）。 */
  note: string;
  source?: string;
}

/** 起义 / 叛乱的进程阶段（读图与排序的语义标签，不是价值判断）。 */
export type UprisingPhase =
  | "outbreak"
  | "spread"
  | "army"
  | "regime"
  | "turning"
  | "decisive"
  | "suppressed"
  | "victory";

export const UPRISING_PHASE_LABELS: Record<UprisingPhase, string> = {
  outbreak: "起事",
  spread: "扩散",
  army: "整军",
  regime: "建号",
  turning: "转折",
  decisive: "决战",
  suppressed: "败亡",
  victory: "改朝",
};

/** 起义进程的一个阶段：某年某月，谁做了什么，结果如何。 */
export interface UprisingStage {
  year: number;
  month?: number;
  phase: UprisingPhase;
  /** 行为主体（如「陈胜、吴广」「刘邦部」「章邯军」）。 */
  actor: string;
  /** 该阶段发生了什么（一句话，含结果）。 */
  note: string;
  /** 史载兵力 / 规模（无确数则省略，不估算）。 */
  strength?: string;
  source?: string;
}

/** 起义性质。 */
export type UprisingKind =
  | "peasant"
  | "military"
  | "clan"
  | "religious"
  | "separatist"
  | "foreign"
  | "revolution";

export const UPRISING_KIND_LABELS: Record<UprisingKind, string> = {
  peasant: "民变",
  military: "兵变",
  clan: "宗室",
  religious: "教门",
  separatist: "割据",
  foreign: "外患",
  revolution: "革命",
};

/** 当期暴乱 / 叛乱 / 民变：记录起讫、处置与结果，可按阶段展开进程。 */
export interface PeriodUprising {
  name: string;
  startYear: number;
  endYear: number;
  /** 起止月（缺省按 1 月 / 12 月）。 */
  startMonth?: number;
  endMonth?: number;
  brief: string;
  /** 起义 / 叛乱策源地参考位置（有记载时填写，用于地图标注）。 */
  ll?: LngLat;
  /** 处置方式（镇压 / 招抚 / 和亲 / 禅让…）。 */
  suppression: string;
  outcome: string;
  source?: string;
  /** 性质（读图着色与图例）。 */
  kind?: UprisingKind;
  /** 所属政权 id（按政权色标记；起义军本身可省略）。 */
  polityId?: string;
  /** 进程阶段（起事 → 扩散 → 整军 → 建号 → 转折 → 败亡 / 改朝）。 */
  stages?: readonly UprisingStage[];
  /** 结局类型（仅用于着色与图标）。 */
  result?: "suppressed" | "compromise" | "dynasty-change" | "partition" | "ongoing";
  /** 若最终改朝换代，新政权名（如「汉」「明」）。 */
  becameName?: string;
}

/** 朝代更替进程的阶段。 */
export type TransitionPhase =
  | "uprising"
  | "spread"
  | "army"
  | "regime"
  | "turning"
  | "decisive"
  | "accession";

export const TRANSITION_PHASE_LABELS: Record<TransitionPhase, string> = {
  uprising: "起事",
  spread: "蔓延",
  army: "成军",
  regime: "立政",
  turning: "转折",
  decisive: "决战",
  accession: "代立",
};

/** 朝代更替的一个阶段。 */
export interface TransitionStage {
  year: number;
  month?: number;
  phase: TransitionPhase;
  /** 主导者（起义军、军阀、新朝君主等）。 */
  actor: string;
  note: string;
  /** 关联政权 id（旧朝 / 新朝 / 起义政权）。 */
  polityId?: string;
  source?: string;
}

/**
 * 朝代更替：把「某年某朝灭亡」展开为从民变到建国的连续过程。
 * 阶段按时间升序；末期 accession 才是新朝确立，之前可能长期并存。
 */
export interface DynasticTransition {
  id: string;
  /** 旧朝名（如「秦」）。 */
  fromName: string;
  /** 新朝名（如「汉」）。 */
  toName: string;
  /** 旧朝在本编年中的期 id。 */
  fromPeriodId: string;
  /** 新朝在本编年中的期 id（同期内更替可相同）。 */
  toPeriodId: string;
  /** 起因（一句话）。 */
  cause: string;
  startYear: number;
  endYear: number;
  /** 进程阶段（按时间升序）。 */
  stages: readonly TransitionStage[];
  /** 结局 / 历史意义。 */
  outcome: string;
  /** 对应起义名（可与 PeriodUprising 互查；无对应则省略）。 */
  uprisingName?: string;
  /** 关联战争 id。 */
  warId?: string;
  /** 史实确定性：documented 有明确记载；debated 年代或细节有争议。 */
  certainty?: "documented" | "debated";
  sources: readonly string[];
}

/** 改变历史进程的发明 / 制度（按年上线，月无考者只写年份）。 */
export interface PeriodInvention {
  name: string;
  year: number;
  month?: number;
  brief: string;
  /** 历史影响（为什么改变进程）。 */
  impact: string;
  source?: string;
}

/** 一期的统治与文明背景（与疆域几何分离，由 registry 按期并入）。 */
export interface ChronicleContext {
  monarchs?: readonly PeriodMonarch[];
  /** 本期主朝政权 id：同月并列多位君主时，读数优先取主朝（如唐而非突厥）。 */
  primaryPolityId?: string;
  uprisings?: readonly PeriodUprising[];
  inventions?: readonly PeriodInvention[];
  /** 本期背景材料的总体出处。 */
  sources?: readonly string[];
}

/** 编年速报条目：播放 / 拖动时间时右侧实时更新的编年体记录。 */
export interface ChronicleAnnal {
  year: number;
  month?: number;
  kind: "capital" | "war" | "politics" | "person" | "territory";
  /** 一句话记事（高亮显示当前年附近的条目）。 */
  text: string;
  /** 关联政权 id（用于按控制方着色）。 */
  polityId?: string;
}

export const FIGURE_STANCE_LABELS: Record<"loyal" | "treacherous" | "notable", string> = {
  loyal: "忠臣 · 名将（绿）",
  treacherous: "权奸 · 乱政（朱）",
  notable: "重要人物（蓝）",
};

/** 人物志：忠臣 / 奸臣 / 重要人物，附生平与结局。 */
export interface ChronicleFigure {
  name: string;
  /** 身份标签（如「忠臣」「奸臣」「名将」「帝姬」）。 */
  role: string;
  /** 生平（1–2 句）。 */
  life: string;
  /** 结局（1 句）。 */
  fate: string;
  /** 评断：忠 / 奸 / 重要（仅用于标签着色，不做道德定论）。 */
  stance: "loyal" | "treacherous" | "notable";
  /** 生年 / 卒年（负数 = 公元前），用于播放时标注「在世 / 登场」。 */
  birthYear?: number;
  /** 生卒月份（1–12）；史籍无载时留空，界面标注「月无考」而不伪造。 */
  birthMonth?: number;
  deathMonth?: number;
  deathYear?: number;
  /** 补充说明（史实争议、传说性质等）。 */
  note?: string;
}

/**
 * 分时段的羁縻 / 都护府辖区（虚线）。`looseTerritory` 是全期有效的一整块；
 * 漠北、安东这类只在某段时间内成立的羁縻府州用本字段，按月份取舍后与
 * `looseTerritory` 一起求并集，画成一圈虚线。
 */
export interface LooseZone {
  id: string;
  /** 示意范围闭合环（手绘概化）。 */
  ring: readonly LngLat[];
  /** 生效起年（含）；缺省 = 全期。 */
  sinceYear?: number;
  sinceMonth?: number;
  /** 失效止年（含）；缺省 = 保持到期终。 */
  untilYear?: number;
  untilMonth?: number;
  note: string;
}

/** 一期之内的一个政权（统一王朝只有一个，分裂期每政权一份）。 */
export interface ChroniclePolity {
  /** 期内唯一 id（如战国「qin-state」）。 */
  id: string;
  name: string;
  /** 深色底图上使用的政权主色（hex）。 */
  color: string;
  /** 疆域要点说明（控制范围、四至、政区背景，2–4 句）。 */
  note: string;
  /** 主疆域示意多边形（闭合，≥3 个顶点）；无 territoryStages 时全期有效。 */
  territory: readonly LngLat[];
  /** 疆域的阶段演变（按月份选当前环，表达扩张 / 鼎盛 / 收缩）。 */
  territoryStages?: readonly TerritoryStage[];
  /** 逐区域取得 / 失去的疆域时间线；存在时优先于 territoryStages。 */
  territoryRegions?: readonly TerritoryRegion[];
  /** 羁縻 / 势力范围（虚线绘制，可缺省）。 */
  looseTerritory?: readonly LngLat[];
  /** 分时段的羁縻范围（虚线绘制，按月份取舍，可缺省）。 */
  looseZones?: readonly LooseZone[];
  capitals: readonly PolityCapital[];
  /** 重要城市采样（渲染为小圆点，放大后出现）；游牧政权可缺省。 */
  cities?: readonly PolityCity[];
  /** 纳入版图的岛屿（海南、台湾、澎湖、库页岛等）与海域示意。 */
  islands?: readonly IslandSeaRegion[];
  sources: readonly string[];
}

/** 核心地区：本期政治 / 财赋 / 军事的枢纽地带（如关中、中原、江南）。 */
export interface CoreRegion {
  name: string;
  /** 名称标注锚点。 */
  ll: LngLat;
  /** 示意范围（可缺省——缺省时只画名称锚点）。 */
  polygon?: readonly LngLat[];
  note: string;
}

/** 政区采样：郡 / 州 / 道 / 路 / 行省 / 省 / 将军辖区 / 都护府……治所 + 一句话。 */
export interface AdminDivision {
  name: string;
  kind: string;
  seat: LngLat;
  note: string;
  /** 今地参考（如「今陕西西安」），用于地图上对应历史治所。 */
  modern?: string;
  /** 设置 / 更名年份（缺省 = 全期存在），如北直隶自明成祖迁都后才有。 */
  sinceYear?: number;
  untilYear?: number;
  sinceMonth?: number;
  untilMonth?: number;
}

/** 岛屿 / 海域示意环（附属于某政权，非实测边界）。 */
export interface IslandSeaRegion {
  name: string;
  /** island = 岛屿实控；sea = 海域 / 群岛示意（虚线）。 */
  kind: "island" | "sea";
  ring: readonly LngLat[];
  /**
   * 归属时间窗（按月生效，缺省 = 全期）：有些岛屿并非政权建国即实控
   * （如台湾 1684 设府方入清版、1895 割日本），或只在某段时间内归属。
   */
  sinceYear?: number;
  sinceMonth?: number;
  untilYear?: number;
  untilMonth?: number;
  note: string;
}

/** 边防 / 大型工程要素。线状（长城、边墙、界壕、运河）或点状（边镇、都护府、要塞）。 */
export interface DefenseFeature {
  id: string;
  name: string;
  kind: string;
  /** 设置 / 修筑年份（缺省 = 全期存在）。 */
  sinceYear?: number;
  sinceMonth?: number;
  /** 废弃 / 内迁年份（缺省 = 保持到期终）。 */
  untilYear?: number;
  untilMonth?: number;
  /** 线状要素途经点（≥2）。 */
  points?: readonly LngLat[];
  /** 点状要素位置。 */
  ll?: LngLat;
  note: string;
}

/** 战争图上要素：行军箭头（advance/retreat）、战场、包围圈。 */
export interface WarOp {
  kind: "arrow" | "retreat" | "battle" | "encircle";
  /** 归属方：1 = sideA，2 = sideB；encircle 多为围方。 */
  side: 1 | 2;
  /** 要素名（如「卫青出定襄」「白起围上党」）。 */
  name: string;
  /** arrow/encircle 的途经点（arrow 首尾为起讫，encircle 为闭合圈）。 */
  points?: readonly LngLat[];
  /** battle 的战场位置。 */
  ll?: LngLat;
  note?: string;
}

export interface WarEvent {
  id: string;
  name: string;
  /** 年份表述（如「前260」或「755 — 763」）；机器可读区间由 parseWarYearRange 解析。 */
  year: string;
  sideA: string;
  sideB: string;
  /** 战场中心（未选 ops 时地图按此聚焦）。 */
  center: LngLat;
  /** 一句话概括。 */
  brief: string;
  /** 经过要点（2–4 句）。 */
  detail: string;
  /** 双方投入规模（约数，宣传性数字注明史载口径）。 */
  scale?: string;
  /** 伤亡 / 被俘 / 溃散（争议处写区间或无确数）。 */
  losses?: string;
  outcome: string;
  ops?: readonly WarOp[];
  /** 战役推进阶段（特殊战争的地图小窗叙事），可缺省。 */
  phases?: readonly WarPhase[];
  sources: readonly string[];
}

export interface ChroniclePeriod {
  id: string;
  name: string;
  /** 分裂期的显示名（如「北宋 · 辽 · 西夏」），缺省用 name。 */
  display?: string;
  yearLabel: string;
  /** 排序用的起讫年（负数 = 公元前），编年时间轴的横轴。 */
  startYear: number;
  endYear: number;
  era: ChronicleEra;
  /** 疆域总述（150 字上下）。 */
  summary: string;
  polities: readonly ChroniclePolity[];
  coreRegions: readonly CoreRegion[];
  divisions: readonly AdminDivision[];
  defenses: readonly DefenseFeature[];
  wars: readonly WarEvent[];
  /** 疆域控制变更（按月份生效；缺省 = 全期固定）。 */
  control?: readonly ControlChange[];
  /** 城级控制变更（按月份生效）。 */
  cityChanges?: readonly CityChange[];
  /** 局部控制区（飞地 / 争夺区），按月份切换归属。 */
  controlZones?: readonly ControlZone[];
  /** 战争造成的局部疆域增减（获得 / 失去），按月生效。 */
  territoryPatches?: readonly TerritoryPatch[];
  /** 编年速报（右侧播放时实时更新；缺省时由战争与控制变更派生）。 */
  annals?: readonly ChronicleAnnal[];
  /** 当期统治（君王 / 暴乱 / 发明），按月实时解析。 */
  context?: ChronicleContext;
  /** 朝代更替过程（起义 → 成军 → 立政 → 改朝），按时间轴解析。 */
  transitions?: readonly DynasticTransition[];
  /** 人物志（右侧底部，默认折叠）。 */
  figures?: readonly ChronicleFigure[];
  /** 本期总体出处（政区与疆域口径）。 */
  sources: readonly string[];
  /** 切到本期的取景：中心 + 目标缩放级。 */
  focus: { center: LngLat; zoom: number };
}
