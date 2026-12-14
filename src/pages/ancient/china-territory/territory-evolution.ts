import type { ControlZone, LngLat, TerritoryPatch, TerritoryStage } from "./types";

/**
 * 疆域时间演变数据：把「每期一张静态极盛图」升级为**疆域是时间的函数**。
 *
 * 三类数据，覆盖用户强调的三种过程：
 * 1. stages —— 朝代疆域逐阶段扩张 / 鼎盛 / 收缩（战国秦、秦、汉、唐、清）。
 * 2. zones  —— 起义军 / 割据势力地盘：从小据点 → 攻城略地 → 鼎盛 → 平叛
 *             收复，ringStages 管范围，changes 管归属（null = 叛军占据）。
 * 3. patches —— 战争驱动的渐进蚕食与「割让变大」（香港三步割让）。
 *
 * 所有坐标均为据谭其骧《中国历史地图集》概化的**示意范围**，非实测边界。
 * rect(w,s,e,n) 生成闭合、简单、不自交的凸环，保证数据不变量成立。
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

/** 把若干矩形并排成一条「逐步东扩」的阶段说明，便于核对年份口径。 */
function stage(
  id: string,
  sinceYear: number,
  ring: readonly LngLat[],
  note: string,
  extra: Partial<TerritoryStage> = {},
): TerritoryStage {
  return { id, sinceYear, ring, note, ...extra };
}

export interface TerritoryEvolution {
  /** 按 polity id 索引的阶段环。 */
  stages?: Record<string, readonly TerritoryStage[]>;
  /** 起义军 / 割据势力地盘。 */
  zones?: readonly ControlZone[];
  /** 额外的战争渐进 patch（按 id 覆盖同名旧 patch）。 */
  patches?: readonly TerritoryPatch[];
}

export const TERRITORY_EVOLUTION: Record<string, TerritoryEvolution> = {
  // ── 战国：秦国由关中一隅逐步东出，长平后取上党，最终并吞六国 ─────────
  zhanguo: {
    stages: {
      "qin-state": [
        stage("qin-guanzhong", -475, rect(103, 31, 110, 36), "战国初秦据关中、汉中，东以黄河为界", {
          phase: "rise",
        }),
        stage("qin-hexishangdang", -356, rect(103, 30, 112, 37), "商鞅变法后秦东进，取河西之地", {
          phase: "rise",
        }),
        stage("qin-bashu", -316, rect(101, 28, 113, 36), "灭巴蜀，据天府之国，国力大增", {
          phase: "rise",
        }),
        stage(
          "qin-shangdang",
          -260,
          rect(101, 28, 115, 37),
          "长平之战尽取赵上党，山东诸国再无抗秦之力",
          {
            warId: "changping",
            phase: "peak",
          },
        ),
        stage("qin-yizhan", -241, rect(101, 27, 117, 38), "秦先后取魏、楚、燕、齐之地，统一在望", {
          phase: "peak",
        }),
      ],
    },
  },

  // ── 秦：并六国后南征百越、北却匈奴，疆域继续扩至岭南与河套 ──────────
  qin: {
    stages: {
      "qin-empire": [
        stage("qin-chuyi", -221, rect(102, 25, 122, 41), "初并六国，疆域东至东海、西至陇西", {
          phase: "peak",
        }),
        stage("qin-henan", -215, rect(101, 21, 123, 42), "蒙恬北击匈奴取河套，筑长城连属", {
          phase: "peak",
        }),
        stage(
          "qin-lingnan",
          -214,
          rect(101, 21, 122, 41),
          "南征百越置南海、桂林、象郡，疆域达岭南",
          {
            warId: "nanzheng-baiyue",
            phase: "peak",
          },
        ),
      ],
    },
  },

  // ── 西汉：从关中中原起步，武帝时河西、西域次第纳入 ──────────────────
  "xi-han": {
    stages: {
      "han-empire": [
        stage(
          "han-chugui",
          -202,
          rect(101, 28, 120, 39),
          "刘邦初定，疆域承秦而略小，诸侯王据东方",
          {
            phase: "rise",
          },
        ),
        stage("han-wudi", -141, rect(100, 26, 121, 40), "武帝即位，削藩集权，开始大规模拓边", {
          phase: "rise",
        }),
        stage("han-hexi", -121, rect(97, 26, 122, 41), "霍去病两出河西，取河西四郡，通西域", {
          warId: "hexi-zhizhan",
          phase: "peak",
        }),
        stage("han-xiyu", -60, rect(84, 26, 123, 42), "设西域都护，西域诸国纳入版图，汉疆极盛", {
          phase: "peak",
        }),
        stage("han-xishuai", -30, rect(90, 27, 121, 41), "元成以降西域渐衰，实际控制区收缩", {
          phase: "decline",
        }),
      ],
    },
  },

  // ── 东汉：黄巾起义军地盘由巨鹿一隅扩至中原，旋即被官军与豪强平定 ────
  "dong-han": {
    zones: [
      {
        id: "huangjin-realm",
        name: "黄巾军",
        kind: "uprising",
        polityId: "dong-han-empire",
        sinceYear: 184,
        untilYear: 192,
        ring: rect(114.5, 37, 115.5, 38),
        ringStages: [
          {
            year: 184,
            month: 2,
            ring: rect(114.5, 37, 115.5, 38),
            note: "张角兄弟起于巨鹿，八州同时响应",
          },
          {
            year: 185,
            month: 1,
            ring: rect(113, 35, 117.5, 38.5),
            note: "黄巾主力转战冀、兖、豫，声势席卷河北",
          },
          { year: 188, month: 1, ring: rect(111, 33, 119, 39), note: "黄巾余部再起，青徐一带蔓延" },
        ],
        changes: [
          { year: 184, month: 2, by: null, note: "黄巾据巨鹿起事，郡县多陷" },
          { year: 186, month: 1, by: "dong-han-empire", note: "皇甫嵩、朱儁分道平定，冀州复归" },
          { year: 188, month: 1, by: null, note: "黄巾余部复起于青徐" },
          { year: 192, month: 1, by: "dong-han-empire", note: "曹操收编青州黄巾，余部平息" },
        ],
        note: "起义军地盘随战事从小据点扩至中原，再逐步被平叛收复；并非一开始就占据全境。",
      },
    ],
  },

  // ── 唐：安史与黄巢两次叛乱的地盘均经历「起事—鼎盛—收复/败亡」────────
  tang: {
    zones: [
      {
        id: "anshi-realm",
        name: "安史叛军",
        kind: "uprising",
        polityId: "tang-empire",
        sinceYear: 755,
        untilYear: 763,
        ring: rect(114, 38, 118, 40),
        ringStages: [
          {
            year: 755,
            month: 12,
            ring: rect(114, 38, 118, 40),
            note: "安禄山反于范阳，据河北一路南下",
          },
          {
            year: 756,
            month: 6,
            ring: rect(110, 33, 118, 40),
            note: "陷洛阳、破潼关，叛军控制两京之间",
          },
          {
            year: 757,
            month: 11,
            ring: rect(109, 34, 117, 39),
            note: "唐军反攻收复两京，叛军退保河北",
          },
          { year: 759, month: 3, ring: rect(111, 35, 117, 40), note: "史思明再陷洛阳，叛军复张" },
        ],
        changes: [
          { year: 755, month: 12, by: null, note: "安史据河北反，唐失河北道" },
          { year: 757, month: 11, by: "tang-empire", note: "香积寺大捷，唐收复长安、洛阳" },
          { year: 759, month: 3, by: null, note: "邺城溃败，史思明再陷洛阳" },
          { year: 763, month: 1, by: "tang-empire", note: "史朝义走死，安史之乱平" },
        ],
        note: "叛军地盘随战事起伏，两京数度易手，平叛后逐步收复，非一上来即据有天下。",
      },
      {
        id: "huangchao-realm",
        name: "黄巢起义军",
        kind: "uprising",
        polityId: "tang-empire",
        sinceYear: 875,
        untilYear: 884,
        ring: rect(113, 33, 115, 35),
        ringStages: [
          {
            year: 875,
            month: 1,
            ring: rect(113, 33, 115, 35),
            note: "王仙芝、黄巢起于濮州，流动作战",
          },
          { year: 879, month: 1, ring: rect(110, 24, 118, 33), note: "转战大江南北，攻广州后北上" },
          { year: 880, month: 12, ring: rect(108, 33, 114, 35), note: "入潼关、占长安，建立大齐" },
          { year: 883, month: 1, ring: rect(109, 33, 113, 35), note: "李克用破巢军，退出长安" },
        ],
        changes: [
          { year: 875, month: 1, by: null, note: "黄巢起事，转战各地" },
          { year: 880, month: 12, by: null, note: "攻入长安，唐僖宗奔蜀" },
          { year: 884, month: 1, by: "tang-empire", note: "黄巢败死狼虎谷，余部平息" },
        ],
        note: "起义军以流动作战为主，地盘随攻占迅速膨胀又迅速丢失，不能用一块静态大环表达。",
      },
    ],
  },

  // ── 北宋：方腊起义占东南一隅，迅速被童贯大军平定 ────────────────────
  beisong: {
    zones: [
      {
        id: "fangla-realm",
        name: "方腊起义军",
        kind: "uprising",
        polityId: "beisong-empire",
        sinceYear: 1120,
        untilYear: 1122,
        ring: rect(118, 28.5, 120, 30.5),
        ringStages: [
          {
            year: 1120,
            month: 10,
            ring: rect(118, 28.5, 120, 30.5),
            note: "方腊起于睦州帮源峒，聚众数万",
          },
          {
            year: 1121,
            month: 3,
            ring: rect(116.5, 27.5, 121, 31),
            note: "连陷东南数州，震动江浙",
          },
        ],
        changes: [
          { year: 1120, month: 10, by: null, note: "方腊据睦州起事" },
          { year: 1121, month: 9, by: "beisong-empire", note: "童贯率军南下，方腊被擒" },
        ],
        note: "起义地盘先在睦州山区，后扩至东南数州，平定后归宋。",
      },
    ],
  },

  // ── 南宋 · 金：钟相杨幺洞庭起义 ──────────────────────────────────────
  "nansong-jin": {
    zones: [
      {
        id: "zhongxiang-realm",
        name: "钟相杨幺起义军",
        kind: "uprising",
        polityId: "nansong",
        sinceYear: 1130,
        untilYear: 1135,
        ring: rect(111.5, 28.5, 113.5, 30),
        ringStages: [
          {
            year: 1130,
            month: 2,
            ring: rect(111.5, 28.5, 113.5, 30),
            note: "钟相起于洞庭，称楚王",
          },
          {
            year: 1132,
            month: 1,
            ring: rect(110.5, 28, 114.5, 30.5),
            note: "杨幺继起，水寨连片，控洞庭湖区",
          },
        ],
        changes: [
          { year: 1130, month: 2, by: null, note: "钟相据洞庭起事" },
          { year: 1135, month: 1, by: "nansong", note: "岳飞平定洞庭，杨幺败死" },
        ],
        note: "起义军以洞庭水寨为根基，先小后大，最终被岳飞水陆并进平定。",
      },
    ],
  },

  // ── 元：红巾军由颍州一隅发展为中原群雄；末年西吴、陈汉、东吴割据江南争雄 ──
  yuan: {
    zones: [
      {
        id: "hongjin-realm",
        name: "刘福通（红巾军）",
        kind: "uprising",
        polityId: "yuan-empire",
        sinceYear: 1351,
        untilYear: 1368,
        ring: rect(115, 33, 117, 34.5),
        ringStages: [
          {
            year: 1351,
            month: 5,
            ring: rect(115, 33, 117, 34.5),
            note: "刘福通起于颍州，以红巾为号",
          },
          { year: 1355, month: 1, ring: rect(113, 32, 119, 36), note: "红巾军数路并进，中原大乱" },
          {
            year: 1358,
            month: 1,
            ring: rect(112, 32, 120, 40),
            note: "毛贵北上逼近大都，察罕帖木儿反攻",
          },
          {
            year: 1366,
            month: 1,
            ring: rect(112.5, 32, 119.8, 37.2),
            note: "察罕父子复山东，北方红巾渐熄；江南诸雄别有专区",
          },
        ],
        changes: [
          { year: 1351, month: 5, by: null, note: "红巾军起事，颍州、蕲州并起" },
          { year: 1359, month: 1, by: "yuan-empire", note: "察罕帖木儿收复中原部分地区" },
          { year: 1368, month: 1, by: null, note: "朱元璋称帝北伐，红巾旧部汇入明军" },
        ],
        note: "红巾军地盘由小而大、由合而分，最终汇入明初统一战争，不是一块静态疆域。",
      },
      {
        id: "zhuwu-realm",
        name: "朱元璋（西吴）",
        kind: "regional",
        color: "#d9a441",
        polityId: "yuan-empire",
        sinceYear: 1356,
        sinceMonth: 3,
        untilYear: 1368,
        untilMonth: 1,
        ring: [
          [110.9, 33.6],
          [119.3, 33.6],
          [119.3, 31.2],
          [119.9, 31.2],
          [119.9, 27.6],
          [110.9, 27.6],
          [110.9, 33.6],
        ],
        ringStages: [
          {
            year: 1356,
            month: 3,
            ring: rect(117.9, 31.3, 118.9, 33.2),
            note: "渡江取集庆，改应天府，据江东一隅",
          },
          {
            year: 1359,
            month: 1,
            ring: [
              [116.9, 33.8],
              [119.3, 33.8],
              [119.3, 31.2],
              [119.9, 31.2],
              [119.9, 28.6],
              [116.9, 28.6],
              [116.9, 33.8],
            ],
            note: "下宁国、徽州，取金华衢州控浙东；东接张士诚，西邻陈友谅",
          },
          {
            year: 1361,
            month: 8,
            // 江东、浙东之外并上江西与蕲黄：西缘 114.6°E 与陈汉收缩后的东缘相接
            ring: [
              [116.9, 33.8],
              [119.3, 33.8],
              [119.3, 31.2],
              [119.9, 31.2],
              [119.9, 27.6],
              [117.2, 27.6],
              [117.2, 26.0],
              [114.6, 26.0],
              [114.6, 31.7],
              [116.9, 31.7],
              [116.9, 33.8],
            ],
            note: "西征破安庆、江州，陈友谅奔武昌；龙兴来归，江西州郡望风归附",
          },
          {
            year: 1364,
            month: 2,
            // 鄱阳湖（1363-08）后武昌仍由陈理据守半年，至城降才并入陈汉故地
            ring: [
              [110.9, 33.6],
              [119.3, 33.6],
              [119.3, 31.2],
              [119.9, 31.2],
              [119.9, 27.6],
              [110.9, 27.6],
              [110.9, 33.6],
            ],
            note: "武昌城降，陈理出降，并陈汉故地；上月已自称吴王，江南无与争锋",
          },
          {
            year: 1367,
            month: 10,
            ring: [
              [110.9, 34.2],
              [122.3, 34.2],
              [122.3, 27.6],
              [110.9, 27.6],
              [110.9, 34.2],
            ],
            note: "灭张士诚并两浙淮东，江南一统",
          },
        ],
        changes: [
          { year: 1356, month: 3, by: null, note: "取集庆自立一系，与红巾若即若离" },
          { year: 1364, month: 1, by: null, note: "自称吴王，建百官司属，自成一朝" },
          { year: 1368, month: 1, by: null, note: "称帝建明，其地转为明之疆域（见明期）" },
        ],
        note: "由红巾濠州一旅而成江东之主：先取集庆为应天，再争浙东，1363 年鄱阳湖灭陈友谅，1367 年灭张士诚，1368 年称帝北伐。",
      },
      {
        id: "chenhan-realm",
        name: "陈友谅（陈汉）",
        kind: "regional",
        color: "#3fa88f",
        polityId: "yuan-empire",
        sinceYear: 1357,
        sinceMonth: 1,
        // 止月含当月：武昌 1364-02 城降，当月起其地已入朱元璋地盘
        untilYear: 1364,
        untilMonth: 1,
        ring: rect(110.9, 25.8, 116.6, 31.6),
        ringStages: [
          {
            year: 1357,
            month: 1,
            ring: rect(112.6, 28.6, 115.4, 31.2),
            note: "袭杀倪文俊，自掌天完兵权，驻武昌",
          },
          {
            year: 1359,
            month: 1,
            ring: rect(110.9, 26.0, 116.6, 31.4),
            note: "连陷江西湖广诸路，迁都江州，自称汉王",
          },
          {
            year: 1360,
            month: 6,
            ring: rect(110.9, 25.8, 116.6, 31.6),
            note: "弑徐寿辉称帝国号汉，疆域极盛，欲顺流并江东",
          },
          {
            year: 1361,
            month: 8,
            ring: rect(110.9, 26.2, 114.6, 31.6),
            note: "安庆、江州、江西次第失守，汉境退守武昌—岳州一线",
          },
          {
            year: 1363,
            month: 7,
            ring: rect(111.2, 27.0, 114.6, 30.9),
            note: "倾国六十万东下围洪都，兵败鄱阳湖",
          },
          {
            year: 1363,
            month: 8,
            ring: rect(112.0, 27.2, 114.6, 31.0),
            note: "陈友谅中流矢死，子陈理嗣立，退保武昌",
          },
        ],
        changes: [
          { year: 1357, month: 1, by: null, note: "袭杀倪文俊，自掌天完兵权" },
          { year: 1360, month: 6, by: null, note: "弑徐寿辉于采石，称帝国号汉" },
          {
            year: 1363,
            month: 8,
            by: null,
            note: "鄱阳湖兵败中流矢死，子陈理嗣立于武昌",
          },
          { year: 1364, month: 2, by: null, note: "武昌城破，陈理出降，汉亡，其地入朱元璋" },
        ],
        note: "由天完旧将而弑主自立，据湖广江西称汉：1360 年极盛而东征失败，1363 年鄱阳湖一战倾覆，次年武昌降，江南之争以朱元璋胜出。",
      },
      {
        id: "zhangzhou-realm",
        name: "张士诚（东吴）",
        kind: "regional",
        color: "#c4559a",
        polityId: "yuan-empire",
        sinceYear: 1353,
        sinceMonth: 5,
        untilYear: 1367,
        untilMonth: 9,
        ring: [
          [119.4, 33.9],
          [122.3, 33.9],
          [122.3, 29.8],
          [120.0, 29.8],
          [120.0, 31.6],
          [119.4, 31.6],
          [119.4, 33.9],
        ],
        ringStages: [
          {
            year: 1353,
            month: 5,
            ring: rect(119.4, 32.0, 121.2, 33.7),
            note: "起泰州白驹场，连下泰州、兴化、高邮",
          },
          {
            year: 1356,
            month: 1,
            ring: [
              [119.4, 33.9],
              [122.3, 33.9],
              [122.3, 29.8],
              [120.0, 29.8],
              [120.0, 31.6],
              [119.4, 31.6],
              [119.4, 33.9],
            ],
            note: "渡江陷平江定都之，苏松杭嘉渐为所有",
          },
          {
            year: 1363,
            month: 9,
            ring: [
              [119.4, 33.9],
              [122.3, 33.9],
              [122.3, 29.8],
              [120.0, 29.8],
              [120.0, 31.6],
              [119.4, 31.6],
              [119.4, 33.9],
            ],
            note: "复叛元自称吴王，与朱元璋连年争长兴常州",
          },
          {
            year: 1366,
            month: 11,
            ring: [
              [119.7, 33.2],
              [122.1, 33.2],
              [122.1, 29.9],
              [120.1, 29.9],
              [120.1, 31.6],
              [119.7, 31.6],
              [119.7, 33.2],
            ],
            note: "徐达常遇春合围平江，筑长围困城十月",
          },
        ],
        changes: [
          { year: 1353, month: 5, by: null, note: "泰州起事，据高邮自号诚王" },
          { year: 1357, month: 8, by: "yuan-empire", note: "降元受太尉，漕粮自海道输大都" },
          { year: 1363, month: 9, by: null, note: "复叛元，自称吴王" },
          { year: 1367, month: 9, by: null, note: "平江城破被俘自缢，其地入朱元璋" },
        ],
        note: "起于盐场而据东南财赋之地：降元复叛、首鼠两端，与朱元璋隔太湖相争十余年，1367 年平江陷而败亡。",
      },
    ],
  },

  // ── 明：李自成起义由陕北灾民发展为攻入北京的大军 ────────────────────
  ming: {
    zones: [
      {
        id: "lizicheng-realm",
        name: "李自成起义军",
        kind: "uprising",
        polityId: "ming-empire",
        sinceYear: 1627,
        untilYear: 1644,
        ring: rect(108, 35.5, 110, 37.5),
        ringStages: [
          {
            year: 1627,
            month: 1,
            ring: rect(108, 35.5, 110, 37.5),
            note: "陕北灾荒，李自成起于米脂",
          },
          {
            year: 1640,
            month: 1,
            ring: rect(106, 32, 113, 37),
            note: "转战河南、湖广，队伍迅速壮大",
          },
          { year: 1643, month: 1, ring: rect(105, 31, 114, 38), note: "攻占西安，建立大顺" },
          { year: 1644, month: 3, ring: rect(106, 34, 117, 41), note: "攻入北京，崇祯自缢" },
        ],
        changes: [
          { year: 1627, month: 1, by: null, note: "陕北民变爆发" },
          { year: 1644, month: 3, by: null, note: "大顺军入京，明亡" },
          { year: 1644, month: 10, by: "ming-empire", note: "山海关战败，退据西安" },
        ],
        note: "起义军从陕北数县发展到据有中原，再因山海关之败迅速收缩，充分体现了过程性。",
      },
    ],
  },

  // ── 清：三藩、太平天国与香港的逐步割让 ────────────────────────────────
  qing: {
    zones: [
      {
        id: "sanfan-realm",
        name: "三藩叛军",
        kind: "uprising",
        polityId: "qing-empire",
        sinceYear: 1673,
        untilYear: 1681,
        ring: rect(104, 24, 108, 27),
        ringStages: [
          { year: 1673, month: 12, ring: rect(104, 24, 108, 27), note: "吴三桂反于云南，据滇黔" },
          { year: 1674, month: 1, ring: rect(104, 23, 112, 28), note: "贵州、湖南响应，叛军东进" },
          {
            year: 1676,
            month: 1,
            ring: rect(103, 24, 113, 32),
            note: "尚之信、耿精忠响应，叛军控制南方数省",
          },
          {
            year: 1680,
            month: 1,
            ring: rect(104, 24, 109, 28),
            note: "清军收复湘桂，叛军退保云南",
          },
        ],
        changes: [
          { year: 1673, month: 12, by: null, note: "三藩之乱爆发，云南、贵州脱离清廷" },
          { year: 1681, month: 1, by: "qing-empire", note: "清军攻入昆明，三藩平定" },
        ],
        note: "藩王叛军地盘先小后大，再随清军反攻逐步收复，最终归清。",
      },
      {
        id: "taiping-realm",
        name: "太平天国",
        kind: "uprising",
        polityId: "qing-empire",
        sinceYear: 1851,
        untilYear: 1864,
        ring: rect(109.5, 23.5, 111, 25),
        ringStages: [
          { year: 1851, month: 1, ring: rect(109.5, 23.5, 111, 25), note: "金田起义，据桂平山区" },
          { year: 1853, month: 3, ring: rect(114, 29, 119, 32), note: "攻占南京，据长江下游" },
          {
            year: 1856,
            month: 1,
            ring: rect(113, 28, 120, 33),
            note: "西征北伐，控制长江中下游数省",
          },
          { year: 1862, month: 1, ring: rect(115, 29, 119, 32), note: "湘军合围天京，地盘日蹙" },
        ],
        changes: [
          { year: 1851, month: 1, by: null, note: "金田起义，建太平天国" },
          { year: 1864, month: 7, by: "qing-empire", note: "天京陷落，太平天国败亡" },
        ],
        note: "太平军从广西金田一隅发展到占据南京，再在湘军进攻下逐步收缩直至败亡。",
      },
      {
        id: "yudu-realm",
        name: "叶尔羌汗国（哲德沙尔）",
        kind: "uprising",
        polityId: "qing-empire",
        sinceYear: 1865,
        untilYear: 1878,
        ring: rect(78, 40, 84, 44),
        ringStages: [
          {
            year: 1865,
            month: 5,
            ring: rect(78, 40, 84, 44),
            note: "阿古柏据喀什，建哲德沙尔政权，新疆失中枢",
          },
          { year: 1870, ring: rect(74.5, 36, 90, 44), note: "东扩乌鲁木齐，新疆大部被割据" },
          {
            year: 1877,
            ring: rect(78, 40, 82, 43),
            note: "左宗棠抬棺出关，肃州、乌鲁木齐相继收复，叛据退缩",
          },
        ],
        changes: [
          { year: 1865, month: 5, by: null, note: "阿古柏在喀什建号，俄国支持，新疆脱离清廷控制" },
          {
            year: 1878,
            month: 1,
            by: "qing-empire",
            note: "左宗棠平定新疆，阿古柏败亡，设新疆建省之基",
          },
        ],
        note: "哲德沙尔从喀什一隅扩张到新疆大部，再随左宗棠西征收复逐步收缩直至败亡。",
      },
    ],
    patches: [
      // 「割让变大」：香港由岛到九龙再到新界，分三步割让，范围逐次扩大。
      {
        id: "hongkong-ceded-stages",
        year: 1842,
        month: 8,
        fromPolityId: "qing-empire",
        toPolityId: null,
        fromName: "英国",
        ring: rect(114.15, 22.2, 114.3, 22.32),
        stages: [
          {
            year: 1842,
            month: 8,
            ring: rect(114.15, 22.2, 114.3, 22.32),
            note: "《南京条约》割香港岛",
          },
          {
            year: 1860,
            month: 10,
            ring: rect(114.15, 22.2, 114.35, 22.42),
            note: "《北京条约》割九龙司地方一区",
          },
          {
            year: 1898,
            month: 6,
            ring: rect(113.85, 22.2, 114.4, 22.6),
            note: "《展拓香港界址专条》租借新界，香港地区扩大",
          },
        ],
        warId: "opium-war",
        note: "香港地区经三次条约逐步扩大：香港岛 → 九龙 → 新界。",
      },
      // 台湾割让后日本逐次巩固全岛控制（示意）。
      {
        id: "taiwan-ceded-stages",
        year: 1895,
        month: 4,
        fromPolityId: "qing-empire",
        toPolityId: null,
        fromName: "日本",
        ring: rect(120.5, 23, 121.5, 24.5),
        stages: [
          {
            year: 1895,
            month: 4,
            ring: rect(120.5, 23, 121.5, 24.5),
            note: "《马关条约》割台湾、澎湖，先据南部",
          },
          {
            year: 1896,
            month: 1,
            ring: rect(120.1, 22, 121.9, 25.3),
            note: "日军北上，逐步控制全岛",
          },
        ],
        warId: "jiawu-war",
        note: "台湾由南部据点扩至全岛控制，非签订条约当日即得全境。",
      },
    ],
  },
};
