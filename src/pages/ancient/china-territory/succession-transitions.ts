import type { ControlZone, LngLat, TerritoryPatch } from "./types";

/**
 * 朝代更替的「占领过渡层」：旧朝不是在某年一夜换成新朝，而是先有新兴势力
 * 起于一隅、逐年蚕食旧朝疆域，最后旧朝核心被占、新朝才建立。
 *
 * 数据落在**旧朝所属期**：用 ControlZone（新兴势力地盘，按 ringStages 从小到
 * 大）把旧朝疆域逐年挖走，再用 TerritoryPatch 把旧朝核心画成虚线旧疆。
 * 新朝自己那期的 territoryRegions 接续其后半段，两期合起来就是连续的
 * 「起事 → 蚕食 → 陷都 → 代立」，而不是时间轴一格一换朝代。
 *
 * 所有环均为据谭其骧《中国历史地图集》与正史概化的示意范围，非实测边界。
 */
function rect(w: number, s: number, e: number, n: number): LngLat[] {
  return [
    [w, s],
    [e, s],
    [e, n],
    [w, n],
    [w, s],
  ];
}

interface Stage {
  year: number;
  month?: number;
  box: readonly [number, number, number, number];
  /** 可选的不规则轮廓；给出时取代 box 生成的矩形，让新势力地盘不像方块。 */
  ring?: readonly LngLat[];
  note: string;
}

interface Succession {
  id: string;
  /** 新兴势力名（地图标注与读图用）。 */
  name: string;
  /** 被蚕食的旧朝主政权 id（必须在本期 polities 内）。 */
  polityId: string;
  kind: ControlZone["kind"];
  sinceYear: number;
  untilYear: number;
  stages: readonly Stage[];
  note: string;
  /** 旧朝都城/核心的失守（虚线旧疆），缺省取最后两阶段之间。 */
  loss?: {
    year: number;
    month?: number;
    box: readonly [number, number, number, number];
    fromName: string;
    note: string;
  };
}

const SUCCESSIONS: readonly Succession[] = [
  // 夏 → 商：商汤自亳起，景亳之命会盟诸侯，鸣条之战后夏亡。
  {
    id: "shang-tang-xia",
    name: "商汤伐夏军",
    polityId: "xia",
    kind: "uprising",
    sinceYear: -1610,
    untilYear: -1600,
    stages: [
      {
        year: -1610,
        box: [114.2, 34.4, 116.0, 35.8],
        note: "商汤都亳，以豫东亳邑为根基",
      },
      {
        year: -1605,
        box: [112.6, 34.2, 116.0, 36.0],
        note: "景亳之命，诸侯会盟，夏室孤立",
      },
      {
        year: -1600,
        box: [110.5, 33.8, 116.0, 36.1],
        note: "鸣条之战夏师败绩，商军尽据夏境",
      },
    ],
    note: "商非一夜代夏：汤自亳起，先服属国，再鸣条决战，夏的豫西与晋南逐块易手。",
    loss: {
      year: -1600,
      box: [110.5, 33.8, 114.0, 36.1],
      fromName: "商",
      note: "鸣条战败，夏后氏宗庙社稷入商（虚线旧疆）。",
    },
  },
  // 商 → 西周：周人自关中翦商，孟津观兵、牧野一战破商。
  {
    id: "zhou-wu-shang",
    name: "周武王伐商军",
    polityId: "shang",
    kind: "uprising",
    sinceYear: -1050,
    untilYear: -1046,
    stages: [
      {
        year: -1050,
        box: [106.0, 34.4, 109.0, 36.4],
        note: "文王受命，周据关中，三分天下有其二",
      },
      {
        year: -1048,
        box: [109.0, 34.0, 113.5, 36.8],
        note: "武王观兵孟津，诸侯会盟，试探商室",
      },
      {
        year: -1046,
        box: [112.8, 34.0, 117.8, 38.5],
        note: "牧野之战商军倒戈，纣王自焚，周据殷畿",
      },
    ],
    note: "武王未直接「变周」：先有关中翦商、孟津会盟，才牧野渡河入殷，商畿与鲁西逐块归周。",
    loss: {
      year: -1046,
      box: [112.8, 36.4, 117.8, 38.5],
      fromName: "周",
      note: "牧野败后商王畿入周，殷遗民封于宋（虚线旧疆）。",
    },
  },
  // 西周 → 春秋：犬戎破镐京，平王东迁，王畿缩至洛邑。
  {
    id: "quanrong-zhou",
    name: "犬戎·申侯联军",
    polityId: "zhou-wangshi",
    kind: "uprising",
    sinceYear: -780,
    untilYear: -771,
    stages: [
      {
        year: -780,
        box: [103.0, 35.0, 106.5, 37.2],
        note: "犬戎据西北，与申侯联络，边患日亟",
      },
      {
        year: -771,
        box: [106.5, 33.6, 110.5, 36.4],
        note: "犬戎攻破镐京，幽王被杀，关中残破",
      },
    ],
    note: "平王东迁不是换朝：先有关中失守、镐京残破，王室才东奔洛邑，西周王畿由戎狄占据。",
    loss: {
      year: -771,
      box: [107.2, 33.6, 110.5, 35.2],
      fromName: "犬戎",
      note: "犬戎陷丰镐，关中王畿尽失（虚线旧疆）。",
    },
  },
  // 秦 → 西汉：陈胜吴广发难，六国复起，巨鹿破秦，刘邦先入关中。
  {
    id: "fanqin-qin",
    name: "反秦义军（陈胜·项羽·刘邦）",
    polityId: "qin-empire",
    kind: "uprising",
    sinceYear: -209,
    untilYear: -206,
    stages: [
      {
        year: -209,
        month: 7,
        box: [115.2, 33.2, 117.0, 34.6],
        note: "陈胜吴广起大泽乡，号张楚，山东响应",
      },
      {
        year: -208,
        box: [112.0, 33.0, 118.5, 37.0],
        note: "项梁立楚怀王，六国旧族复国，秦军主力北上",
      },
      {
        year: -207,
        month: 12,
        box: [109.0, 35.0, 118.0, 39.5],
        note: "巨鹿之战项羽破章邯、王离，秦军主力尽没",
      },
      {
        year: -206,
        month: 10,
        box: [104.0, 32.0, 116.0, 37.0],
        note: "刘邦入咸阳，子婴出降，秦亡；关中、中原已易主",
      },
    ],
    note: "秦亡是逐块崩解：大泽乡首难、六国复国、巨鹿破军、刘邦入关，秦的山东、河北、关中先后脱离。",
    loss: {
      year: -206,
      month: 10,
      box: [104.0, 32.0, 110.0, 36.5],
      fromName: "汉",
      note: "刘邦先入关中，秦王子婴降，关中归汉（虚线旧疆）。",
    },
  },
  // 西汉 → 新 → 东汉：王莽代汉、绿林赤眉入关、刘秀定河北。
  {
    id: "green-forest-han",
    name: "绿林赤眉军",
    polityId: "han-empire",
    kind: "uprising",
    sinceYear: 17,
    untilYear: 23,
    stages: [
      { year: 17, box: [112.0, 30.8, 114.0, 32.8], note: "王匡王凤起绿林山，荆州饥民响应" },
      { year: 18, box: [114.0, 34.4, 117.0, 36.4], note: "樊崇起赤眉于琅琊，转战青徐" },
      {
        year: 23,
        month: 2,
        box: [112.0, 32.0, 117.0, 36.0],
        note: "昆阳之战破新军，绿林军入洛阳、长安",
      },
    ],
    note: "王莽代汉后天下并非即刻归刘秀：绿林据荆州、赤眉转青徐，昆阳一战新军溃，两京才易主。",
    loss: {
      year: 23,
      month: 9,
      box: [104.0, 32.0, 111.0, 36.0],
      fromName: "绿林军",
      note: "绿林军入长安，王莽被杀，西汉宗庙隳（虚线旧疆）。",
    },
  },
  // 东汉 → 三国：黄巾乱后州牧割据、董卓入洛、曹操奉天子、曹丕受禅。
  {
    id: "cao-wei-han",
    name: "曹操魏国（代汉）",
    polityId: "dong-han-empire",
    kind: "regional",
    sinceYear: 190,
    untilYear: 220,
    stages: [
      { year: 190, box: [112.0, 34.0, 116.0, 36.5], note: "关东联军讨董，州牧拥兵，汉室失其方镇" },
      {
        year: 196,
        month: 8,
        box: [110.0, 33.5, 116.0, 37.0],
        note: "曹操迎献帝于许，奉天子以令不臣",
      },
      { year: 208, box: [108.0, 32.0, 118.0, 38.0], note: "赤壁败后三分，魏据中原河北" },
      { year: 220, month: 10, box: [108.0, 32.0, 118.0, 40.0], note: "曹丕受禅建魏，东汉亡" },
    ],
    note: "汉亡是三十年过程：讨董联军、州牧割据、曹操奉天子、赤壁三分，最后才受禅；河北中原先入魏。",
    loss: {
      year: 220,
      month: 10,
      box: [110.0, 34.0, 116.0, 36.0],
      fromName: "魏",
      note: "曹丕受禅，汉献帝山阳公，中原 core 归魏（虚线旧疆）。",
    },
  },
  // 西晋 → 东晋：八王之乱、永嘉南渡，江北尽入汉赵。
  {
    id: "yongjia-jin",
    name: "汉赵（永嘉之乱）",
    polityId: "jin-empire",
    kind: "uprising",
    sinceYear: 304,
    untilYear: 316,
    stages: [
      { year: 304, box: [110.0, 36.0, 113.5, 39.5], note: "刘渊称汉王于离石，并州响应的匈奴部" },
      { year: 311, box: [112.0, 34.0, 117.0, 38.0], note: "永嘉之乱，洛阳陷落，怀帝被掳" },
      { year: 316, box: [104.0, 33.5, 114.0, 38.0], note: "长安陷，愍帝出降，西晋亡；晋室南渡" },
    ],
    note: "不是一夜「变东晋」：八王乱后刘渊起兵，洛阳、长安相继陷落，江北关中尽失，晋室才退保江东。",
    loss: {
      year: 316,
      box: [108.0, 33.0, 116.0, 36.0],
      fromName: "汉赵",
      note: "两京陷落，中原入汉赵，西晋宗庙北迁（虚线旧疆）。",
    },
  },
  // 隋 → 唐：炀帝滥用民力，瓦岗据豫东、李渊晋阳起兵入关。
  {
    id: "tang-sui",
    name: "瓦岗军·李渊唐军",
    polityId: "sui-empire",
    kind: "uprising",
    sinceYear: 611,
    untilYear: 618,
    stages: [
      { year: 611, box: [116.5, 35.0, 119.0, 37.0], note: "王薄长白山起义，山东民变燎原" },
      { year: 616, box: [112.0, 33.0, 117.0, 36.5], note: "瓦岗军取兴洛仓，开仓赈民，据豫东" },
      {
        year: 617,
        month: 5,
        box: [108.0, 34.0, 114.0, 38.0],
        note: "李渊晋阳起兵，十一月入长安，立恭帝",
      },
      {
        year: 618,
        month: 5,
        box: [104.0, 32.0, 118.0, 39.0],
        note: "江都兵变炀帝死，李渊称帝建唐",
      },
    ],
    note: "隋亡不是一夜换代：山东民变、瓦岗据仓、晋阳起兵先入关中，江都兵变后炀帝才死，唐承隋制。",
    loss: {
      year: 618,
      month: 5,
      box: [110.0, 32.0, 116.0, 37.0],
      fromName: "唐",
      note: "炀帝崩于江都，隋廷瓦解，中原关中归唐（虚线旧疆）。",
    },
  },
  // 唐 → 五代：黄巢乱后唐廷失御，朱温以宣武镇兼并中原，逼哀帝禅位。
  {
    id: "zhuwen-tang",
    name: "朱温宣武军（后梁）",
    polityId: "tang-empire",
    kind: "regional",
    sinceYear: 883,
    untilYear: 907,
    stages: [
      {
        year: 883,
        box: [113.0, 33.8, 116.0, 36.4],
        note: "朱温以同州降唐，赐名全忠，据汴州宣武镇",
      },
      { year: 901, box: [108.0, 33.0, 117.0, 37.0], note: "朱温入关中挟昭宗，尽诛宦官，唐廷受制" },
      { year: 907, month: 4, box: [104.0, 32.0, 118.0, 38.0], note: "逼哀帝禅位，建后梁，唐亡" },
    ],
    note: "唐亡是藩镇蚕食：黄巢乱后朱温以汴州为基，先兼中原、再挟天子，最后才禅代。",
    loss: {
      year: 907,
      month: 4,
      box: [110.0, 34.0, 116.0, 36.5],
      fromName: "后梁",
      note: "朱温受禅，唐宗庙迁洛，中原入梁（虚线旧疆）。",
    },
  },
  // 东晋 → 刘宋：桓玄之乱后刘裕北伐立功，回师受禅，晋室宗庙南迁。
  {
    id: "liu-yu-jin",
    name: "刘裕宋军",
    polityId: "dongjin",
    kind: "regional",
    sinceYear: 410,
    untilYear: 420,
    stages: [
      { year: 410, box: [118.0, 30.0, 121.0, 32.5], note: "刘裕讨平桓玄，收复建康，东晋政出刘氏" },
      { year: 417, box: [106.0, 33.0, 112.0, 37.0], note: "北伐灭后秦，取长安、关中，威权极盛" },
      { year: 420, box: [114.0, 28.0, 121.2, 33.8], note: "刘裕受禅建宋，东晋亡，江南归宋" },
    ],
    note: "晋不是一夜变宋：桓玄乱后刘裕复原建康、北伐关中，积累十余年才受禅，江东荆襄逐块归宋。",
    loss: {
      year: 420,
      box: [116.0, 30.0, 121.2, 33.8],
      fromName: "宋",
      note: "刘裕受禅，晋帝为零陵王，江东王畿入宋（虚线旧疆）。",
    },
  },
  // 明 → 清：李自成破北京、吴三桂开关，清军入关后南明仍 resist。
  {
    id: "qing-ming",
    name: "李自成大顺军",
    polityId: "ming-empire",
    kind: "uprising",
    sinceYear: 1627,
    untilYear: 1644,
    stages: [
      {
        year: 1627,
        box: [108.4, 35.8, 110.2, 37.4],
        ring: [
          [108.4, 35.8],
          [108.6, 36.8],
          [109.4, 37.4],
          [110.2, 37.0],
          [110.0, 36.0],
          [109.2, 35.5],
          [108.4, 35.8],
        ],
        note: "陕北灾荒，李自成起于米脂，转战陕晋",
      },
      {
        year: 1635,
        box: [106.0, 32.4, 113.2, 37.6],
        ring: [
          [106.0, 32.4],
          [106.4, 34.6],
          [107.6, 36.6],
          [109.4, 37.6],
          [111.4, 37.2],
          [112.8, 35.8],
          [113.2, 33.8],
          [112.0, 32.2],
          [110.0, 31.6],
          [108.0, 31.8],
          [106.0, 32.4],
        ],
        note: "荥阳大会后转战河南、湖广，队伍迅速壮大",
      },
      {
        year: 1643,
        box: [104.8, 30.8, 113.0, 37.0],
        ring: [
          [104.8, 32.0],
          [105.0, 34.2],
          [106.0, 36.2],
          [107.8, 37.0],
          [110.2, 36.8],
          [112.2, 35.6],
          [113.0, 33.8],
          [112.6, 31.8],
          [111.2, 30.8],
          [109.2, 31.0],
          [107.2, 31.6],
          [105.6, 31.6],
          [104.8, 32.0],
        ],
        note: "攻占西安，建立大顺；旋取襄阳，据关中—荆襄",
      },
      {
        year: 1644,
        month: 3,
        box: [105.0, 33.4, 118.2, 41.2],
        ring: [
          [105.0, 33.4],
          [105.8, 35.6],
          [107.6, 37.8],
          [109.8, 39.6],
          [112.4, 41.0],
          [115.4, 41.2],
          [117.6, 40.6],
          [118.2, 39.0],
          [117.0, 37.2],
          [115.0, 35.4],
          [112.6, 34.6],
          [110.0, 33.6],
          [107.4, 33.2],
          [105.0, 33.4],
        ],
        note: "破北京，崇祯自缢，明亡；旋败于山海关",
      },
    ],
    note: "明亡是民变与边患叠加：陕北起事、转战中原、据关中、破北京，北京陷后南明仍据江南数年。",
    loss: {
      year: 1644,
      month: 3,
      box: [112.0, 36.0, 118.0, 41.0],
      fromName: "大顺",
      note: "北京陷，崇祯自缢煤山，河北京畿入大顺（虚线旧疆）。",
    },
  },
];

/** 每个占领过渡层所属的编年期（旧朝所在期）。 */
const PERIOD_OF: Record<string, string> = {
  "shang-tang-xia": "xia",
  "zhou-wu-shang": "shang",
  "quanrong-zhou": "xi-zhou",
  "fanqin-qin": "qin",
  "green-forest-han": "xi-han",
  "cao-wei-han": "dong-han",
  "yongjia-jin": "xi-jin",
  "liu-yu-jin": "dongjin-shiliuguo",
  "tang-sui": "sui",
  "zhuwen-tang": "tang",
  "qing-ming": "ming",
};

/** 按期间索引的占领过渡层，供 registry 并入 controlZones / territoryPatches。 */
const zoneMap: Record<string, ControlZone[]> = {};
const patchMap: Record<string, TerritoryPatch[]> = {};

for (const item of SUCCESSIONS) {
  const periodId = PERIOD_OF[item.id];
  const zone: ControlZone = {
    id: `succession-${item.id}`,
    name: item.name,
    kind: item.kind,
    polityId: item.polityId,
    sinceYear: item.sinceYear,
    untilYear: item.untilYear,
    ring: item.stages[0].ring ? [...item.stages[0].ring] : rect(...item.stages[0].box),
    ringStages: item.stages.map((stage) => ({
      year: stage.year,
      month: stage.month,
      ring: stage.ring ? [...stage.ring] : rect(...stage.box),
      note: stage.note,
    })),
    changes: [
      {
        year: item.sinceYear,
        by: null,
        note: `${item.name}起事，旧朝失其地`,
      },
    ],
    note: item.note,
  };
  if (!zoneMap[periodId]) zoneMap[periodId] = [];
  zoneMap[periodId].push(zone);
  if (item.loss) {
    const patch: TerritoryPatch = {
      id: `succession-loss-${item.id}`,
      year: item.loss.year,
      month: item.loss.month,
      fromPolityId: item.polityId,
      toPolityId: null,
      fromName: item.loss.fromName,
      ring: rect(...item.loss.box),
      note: item.loss.note,
    };
    if (!patchMap[periodId]) patchMap[periodId] = [];
    patchMap[periodId].push(patch);
  }
}

export const SUCCESSION_ZONES: Readonly<Record<string, readonly ControlZone[]>> = zoneMap;
export const SUCCESSION_PATCHES: Readonly<Record<string, readonly TerritoryPatch[]>> = patchMap;
