import type { UprisingKind, UprisingStage } from "./types";

/**
 * 起义 / 叛乱的进程档案：把「起讫年 + 一句结果」展开为按月的阶段。
 *
 * 口径：
 * - 阶段只取正史、编年体与档案有明确记载的节点（起事、建号、决战、败亡、
 *   代立），不按月推演、不虚构兵力；兵力数字照录史载口径，无确数则省略。
 * - 与《dynastic-transitions》互为表里：这里写「这一支起义自己怎么走」，
 *   那里写「旧朝如何被取代」。
 * - 名称必须与 PERIOD_CONTEXTS 中的条目完全一致，registry 按期合并。
 */
export interface UprisingProfile {
  kind?: UprisingKind;
  result?: "suppressed" | "compromise" | "dynasty-change" | "partition" | "ongoing";
  becameName?: string;
  stages?: readonly UprisingStage[];
}

function st(
  year: number,
  month: number | undefined,
  phase: UprisingStage["phase"],
  actor: string,
  note: string,
  extra: Partial<UprisingStage> = {},
): UprisingStage {
  return { year, month, phase, actor, note, ...extra };
}

export const UPRISING_PROFILES: Record<string, Record<string, UprisingProfile>> = {
  xia: {
    "太康失国 · 后羿代夏": {
      kind: "clan",
      result: "compromise",
      stages: [
        st(
          -2000,
          undefined,
          "outbreak",
          "有穷后羿",
          "后羿自鉏迁于穷石，因夏民以代夏政，太康失国。",
        ),
        st(-1990, undefined, "regime", "后羿", "后羿恃射不修民事，弃武罗、伯因等贤臣。"),
        st(-1905, undefined, "turning", "寒浞", "寒浞杀后羿而代之，夏统中断。"),
        st(-1905, undefined, "victory", "少康", "少康收夏众，灭浇、豷，复禹之绩，是为少康中兴。"),
      ],
    },
  },
  "xi-zhou": {
    三监之乱: {
      kind: "clan",
      result: "suppressed",
      stages: [
        st(-1042, undefined, "outbreak", "管叔、蔡叔、武庚", "武王崩，成王幼，三监联殷遗民叛周。"),
        st(-1042, undefined, "spread", "东方诸国", "奄、蒲姑等东方旧国响应，周室仅控关中与洛邑。"),
        st(-1041, undefined, "army", "周公旦", "周公东征，作《大诰》，率师东进。"),
        st(-1039, undefined, "suppressed", "周公旦", "诛武庚、管叔，放蔡叔，迁殷顽民于洛邑。"),
      ],
    },
    国人暴动: {
      kind: "peasant",
      result: "compromise",
      stages: [
        st(-841, undefined, "outbreak", "镐京国人", "厉王专利、弭谤，国人围王宫，厉王奔彘。"),
        st(
          -841,
          undefined,
          "regime",
          "周定公、召穆公",
          "周召二公共理国政，号「共和」，共和元年为确切纪年之始。",
        ),
        st(-828, undefined, "victory", "周宣王", "共和十四年厉王死，宣王即位，周室暂中兴。"),
      ],
    },
  },
  qin: {
    陈胜吴广起义: {
      kind: "peasant",
      result: "dynasty-change",
      becameName: "汉",
      stages: [
        st(
          -209,
          7,
          "outbreak",
          "陈胜、吴广",
          "戍卒九百人失期于大泽乡，斩木为兵，中国史上第一次大规模平民起义。",
          { strength: "戍卒九百人（《史记》口径）" },
        ),
        st(-209, 7, "regime", "陈胜", "攻占陈县，自立为王，号「张楚」，以「伐无道、诛暴秦」为号。"),
        st(
          -209,
          9,
          "spread",
          "周文、武臣、刘邦、项梁",
          "周文西至戏，武臣略赵，刘邦起沛、项梁项羽起吴，天下响应。",
        ),
        st(-208, undefined, "turning", "章邯", "章邯率骊山徒反击，周文败死，吴广为部将田臧所杀。"),
        st(-208, 12, "suppressed", "庄贾", "陈胜退至下城父，为车夫庄贾所杀；余部归项梁、刘邦。"),
        st(
          -206,
          10,
          "victory",
          "刘邦",
          "刘邦入咸阳，秦王子婴出降；此后楚汉相争，前 202 年刘邦称帝建汉。",
        ),
      ],
    },
  },
  "xi-han": {
    七国之乱: {
      kind: "clan",
      result: "suppressed",
      stages: [
        st(
          -154,
          undefined,
          "outbreak",
          "吴王刘濞",
          "晁错议削藩，吴楚以「清君侧、诛晁错」为名起兵，七国同反。",
        ),
        st(-154, undefined, "spread", "吴楚联军", "吴楚攻梁，梁王刘武坚守睢阳，叛军受阻。"),
        st(-154, undefined, "turning", "周亚夫", "汉军据荥阳、断吴楚粮道，叛军饥困。"),
        st(
          -154,
          undefined,
          "suppressed",
          "周亚夫",
          "吴王败走东越被杀，楚王自杀，三个月平定；此后诸侯王仅食租税。",
        ),
      ],
    },
  },
  "dong-han": {
    黄巾起义: {
      kind: "religious",
      result: "suppressed",
      stages: [
        st(
          184,
          2,
          "outbreak",
          "张角",
          "太平道以「苍天已死，黄天当立，岁在甲子，天下大吉」为号，三十六方同日起事。",
        ),
        st(
          184,
          3,
          "spread",
          "张角、张宝、张梁",
          "黄巾遍及青徐幽冀荆扬兖豫八州，京师震动，党锢解除。",
        ),
        st(184, 5, "turning", "皇甫嵩、曹操", "长社之战火攻破波才，曹操为骑都尉击颍川黄巾。"),
        st(184, 11, "suppressed", "皇甫嵩", "张角病死，张梁、张宝相继战死，主力瓦解。"),
        st(
          185,
          undefined,
          "spread",
          "各地余部",
          "余部与黑山、白波等继续活动，州牧拥兵，割据之势已成。",
        ),
      ],
    },
  },
  "xi-jin": {
    八王之乱: {
      kind: "clan",
      result: "partition",
      stages: [
        st(
          291,
          3,
          "outbreak",
          "贾后、司马亮、司马玮",
          "贾后杀杨骏，楚王玮杀汝南王亮，又诛玮，宗室内战开始。",
        ),
        st(300, undefined, "turning", "司马伦", "赵王伦废惠帝自立，诸王起兵讨之，战火扩至中原。"),
        st(
          303,
          undefined,
          "spread",
          "司马颖、司马颙、司马越",
          "成都王、河间王、东海王连年混战，洛阳、邺城残破。",
        ),
        st(
          306,
          undefined,
          "suppressed",
          "司马越",
          "惠帝暴卒，怀帝即位，司马越掌权，八王之乱止而国力尽丧。",
        ),
      ],
    },
    永嘉之乱: {
      kind: "foreign",
      result: "partition",
      stages: [
        st(304, undefined, "outbreak", "刘渊", "匈奴刘渊称汉王于左国城，五胡建政之始。"),
        st(311, 6, "decisive", "石勒、王弥", "汉赵军破洛阳，怀帝被俘，史称永嘉之乱。"),
        st(316, 11, "suppressed", "刘曜", "长安陷落，愍帝出降，西晋亡。"),
        st(317, undefined, "victory", "司马睿", "司马睿称晋王于建康，北方进入十六国，南北分裂。"),
      ],
    },
  },
  nanbeichao: {
    六镇起义: {
      kind: "military",
      result: "suppressed",
      stages: [
        st(523, undefined, "outbreak", "破六韩拔陵", "沃野镇民破六韩拔陵起兵，六镇军民响应。"),
        st(
          524,
          undefined,
          "spread",
          "六镇军民",
          "起义遍及怀朔、武川、抚冥等镇，北魏调柔然兵夹击。",
        ),
        st(525, undefined, "turning", "尔朱荣", "北魏借柔然兵力镇压，二十余万镇民被迁往河北就食。"),
        st(
          528,
          undefined,
          "suppressed",
          "尔朱荣",
          "河北起义再起，尔朱荣逐一平定，契胡军事集团崛起。",
        ),
      ],
    },
  },
  sui: {
    隋末民变: {
      kind: "peasant",
      result: "dynasty-change",
      becameName: "唐",
      stages: [
        st(
          611,
          undefined,
          "outbreak",
          "王薄",
          "长白山王薄作《无向辽东浪死歌》起事，山东民变蜂起。",
        ),
        st(
          613,
          undefined,
          "spread",
          "杨玄感",
          "杨玄感黎阳起兵反炀帝，虽速败，却暴露统治集团分裂。",
        ),
        st(
          617,
          2,
          "army",
          "李密、翟让",
          "瓦岗军取兴洛仓，开仓赈民，众至数十万，成为最强民变武装。",
        ),
        st(
          617,
          5,
          "regime",
          "李渊",
          "李渊晋阳起兵，十一月入长安，立杨侑为恭帝，遥尊炀帝为太上皇。",
        ),
        st(618, 3, "turning", "宇文化及", "江都兵变，炀帝被杀，隋室失去核心。"),
        st(
          618,
          5,
          "victory",
          "李渊",
          "李渊称帝建唐；621 年虎牢之战破窦建德、降王世充，624 年基本统一。",
        ),
      ],
    },
  },
  tang: {
    安史之乱: {
      kind: "military",
      result: "suppressed",
      stages: [
        st(
          755,
          11,
          "outbreak",
          "安禄山",
          "安禄山以讨杨国忠为名，率范阳、平卢、河东三镇兵反于范阳。",
          { strength: "约十五万（《资治通鉴》口径）" },
        ),
        st(756, 1, "spread", "安禄山", "叛军渡河，陷陈留、荥阳，攻洛阳；安禄山称大燕皇帝。"),
        st(756, 6, "decisive", "哥舒翰", "潼关失守，玄宗奔蜀，马嵬驿兵变，太子李亨北上灵武即位。"),
        st(757, 1, "turning", "安庆绪", "安庆绪杀安禄山；唐借回纥兵收复长安、洛阳。"),
        st(759, undefined, "spread", "史思明", "史思明杀安庆绪，再陷洛阳，称大燕皇帝。"),
        st(
          763,
          1,
          "suppressed",
          "史朝义",
          "史朝义自杀，历时八年的安史之乱平定；藩镇割据自此成形。",
        ),
      ],
    },
    黄巢起义: {
      kind: "peasant",
      result: "suppressed",
      becameName: "大齐（旋亡）",
      stages: [
        st(875, undefined, "outbreak", "王仙芝", "王仙芝起于长垣，黄巢响应，转战山东、河南。"),
        st(878, 2, "turning", "王仙芝", "王仙芝战死黄梅，黄巢称「冲天大将军」，改元王霸。"),
        st(879, undefined, "spread", "黄巢", "渡江南下，克广州，转战岭南、荆襄，再北上中原。"),
        st(880, 12, "regime", "黄巢", "攻入长安，称帝，国号大齐，改元金统。"),
        st(882, undefined, "turning", "朱温", "朱温降唐，李克用等合兵围长安，黄巢退出。"),
        st(884, 6, "suppressed", "黄巢", "黄巢败死狼虎谷（一说自刎，一说为外甥所杀，待考）。"),
      ],
    },
  },
  "wudai-shiguo": {
    陈桥兵变: {
      kind: "military",
      result: "dynasty-change",
      becameName: "宋",
      stages: [
        st(960, 1, "outbreak", "赵匡胤", "北汉与契丹南下，殿前都点检赵匡胤率军北征，夜宿陈桥驿。"),
        st(960, 1, "army", "赵匡义、赵普", "将士黄袍加身，拥立赵匡胤，回师开封。"),
        st(960, 1, "regime", "赵匡胤", "周恭帝禅位，赵匡胤称帝，国号宋，仍都开封。"),
        st(961, undefined, "turning", "赵匡胤", "杯酒释兵权，收禁军将领兵权，确立文臣知州。"),
        st(979, undefined, "victory", "宋太宗", "灭北汉，基本结束五代十国分裂。"),
      ],
    },
  },
  beisong: {
    方腊起义: {
      kind: "religious",
      result: "suppressed",
      stages: [
        st(1120, 10, "outbreak", "方腊", "方腊以摩尼教聚众起于睦州青溪，杀官吏、焚宫室。"),
        st(1120, 12, "spread", "方腊", "连克睦、歙、杭、婺、衢、处六州，东南震动。"),
        st(1121, 1, "turning", "童贯", "童贯率十五万禁军南下，招降与剿杀并用。"),
        st(
          1121,
          4,
          "suppressed",
          "韩世忠、王渊",
          "方腊退守帮源洞被俘，押京处死；余部至 1122 年方平。",
        ),
      ],
    },
  },
  yuan: {
    红巾军起义: {
      kind: "religious",
      result: "dynasty-change",
      becameName: "明",
      stages: [
        st(
          1351,
          5,
          "outbreak",
          "韩山童、刘福通",
          "白莲教聚众，以「明王出世、弥勒下生」为号，韩山童被捕杀，刘福通继续起事。",
        ),
        st(
          1351,
          8,
          "spread",
          "徐寿辉、郭子兴、张士诚",
          "红巾军分头起事，徐寿辉称帝于蕲水，郭子兴据濠州。",
        ),
        st(1355, 2, "regime", "刘福通", "迎韩林儿为帝，号小明王，国号宋，建元龙凤。"),
        st(
          1356,
          3,
          "army",
          "朱元璋",
          "朱元璋取集庆，改应天府，收编民兵、屯田立制，由流民武装转为正规军。",
        ),
        st(
          1363,
          undefined,
          "decisive",
          "朱元璋",
          "鄱阳湖之战破陈友谅；1367 年灭张士诚、方国珍，统一江南。",
        ),
        st(1368, 1, "victory", "朱元璋", "称帝建明，年号洪武；八月徐达入大都，元顺帝北遁。"),
      ],
    },
  },
  ming: {
    李自成起义: {
      kind: "peasant",
      result: "suppressed",
      becameName: "大顺（旋亡）",
      stages: [
        st(
          1629,
          undefined,
          "outbreak",
          "李自成",
          "陕北连年大旱，李自成参加王嘉胤部起义，后为闯将。",
        ),
        st(
          1635,
          1,
          "spread",
          "高迎祥、张献忠、李自成",
          "荥阳大会，十三家分路出击，起义军由流动作战转向协同。",
        ),
        st(
          1636,
          7,
          "army",
          "李自成",
          "高迎祥被俘死，李自成继称闯王，整饬军纪、以「均田免赋」号召。",
        ),
        st(1641, 1, "decisive", "李自成", "破洛阳、杀福王，三打开封，控河南、湖北大部。"),
        st(1644, 1, "regime", "李自成", "在西安称帝，国号大顺，改元永昌，设官分职。"),
        st(
          1644,
          3,
          "victory",
          "李自成",
          "攻入北京，崇祯帝自缢；旋于山海关败于清吴联军，1645 年败死。",
        ),
      ],
    },
  },
  qing: {
    三藩之乱: {
      kind: "separatist",
      result: "suppressed",
      stages: [
        st(
          1673,
          11,
          "outbreak",
          "吴三桂",
          "撤藩令下，吴三桂反于云南，杀巡抚朱国治，自称天下都招讨兵马大元帅。",
        ),
        st(
          1674,
          undefined,
          "spread",
          "耿精忠、尚可喜",
          "耿精忠据福建、尚之信据广东响应，广西孙延龄、陕西王辅臣亦反。",
        ),
        st(
          1676,
          undefined,
          "turning",
          "康熙帝",
          "清军先定陕西、福建，耿精忠、尚之信相继降，叛军被分割。",
        ),
        st(1678, 3, "regime", "吴三桂", "吴三桂在衡州称帝，国号周，改元昭武，数月后病死。"),
        st(1681, 10, "suppressed", "赵良栋、彰泰", "清军攻入昆明，吴世璠自杀，三藩之乱平。"),
      ],
    },
    太平天国: {
      kind: "religious",
      result: "suppressed",
      stages: [
        st(1851, 1, "outbreak", "洪秀全、杨秀清", "金田起义，建号太平天国，称天王。"),
        st(1851, 12, "army", "洪秀全", "永安建制，封五王、颁《太平礼制》，由教众编为正规军。"),
        st(1853, 3, "regime", "洪秀全", "攻占南京，定都天京，颁《天朝田亩制度》。"),
        st(1856, 9, "turning", "韦昌辉、石达开", "天京事变，杨秀清被杀，石达开出走，元气大伤。"),
        st(1864, 7, "suppressed", "曾国荃", "湘军破天京，洪秀全已病死，太平天国亡。"),
      ],
    },
    辛亥革命: {
      kind: "revolution",
      result: "dynasty-change",
      becameName: "中华民国",
      stages: [
        st(
          1911,
          10,
          "outbreak",
          "文学社、共进会",
          "武昌新军起义，攻占楚望台军械库，成立湖北军政府。",
        ),
        st(
          1911,
          11,
          "spread",
          "各省咨议局、新军",
          "湖南、陕西、江西、江苏等十余省宣布独立，清廷号令不出直隶。",
        ),
        st(1912, 1, "regime", "孙中山", "中华民国临时政府在南京成立，孙中山就任临时大总统。"),
        st(1912, 2, "victory", "袁世凯、清廷", "南北议和，清帝溥仪退位，两千余年帝制终结。"),
      ],
    },
  },
};
