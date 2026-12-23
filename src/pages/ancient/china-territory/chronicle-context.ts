import { toMonthIndex } from "./chronicle-time";
import type { ChronicleContext, PeriodInvention, PeriodMonarch, PeriodUprising } from "./types";

/**
 * 当朝统治背景：暴乱处置 / 改变历史进程的发明。
 * **君主年表已移入 `chronicle-monarchs.ts`**（完整帝系、大汗、赞普、摄政），
 * 由 registry 并入 context；这里只保留暴乱与发明，避免同一批君主维护两份。
 * 与疆域几何分离，由 registry 按期并入；时间轴按月解析「此刻在位的君王」
 * 与「本期正在处理的暴乱」，发明按上线年份逐条浮现。
 * 年月只写通行说法；无考者不补造月份。
 */
export const PERIOD_CONTEXTS: Record<string, ChronicleContext> = {
  xia: {
    uprisings: [
      {
        name: "太康失国 · 后羿代夏",
        startYear: -2000,
        endYear: -1900,
        brief: "有穷后羿逐太康，又为寒浞所杀；夏统中断数十年。",
        suppression: "少康收夏遗民，先灭寒浞之子浇、豷，再复国。",
        outcome: "少康中兴，夏室复续。",
        source: "《史记·夏本纪》《左传》",
      },
    ],
    inventions: [
      {
        name: "二里头青铜礼器铸造",
        year: -1750,
        brief: "青铜爵、鼎与宫室基址显示礼制化生产。",
        impact: "礼器成为王权与等级的物质载体。",
        source: "二里头遗址考古报告",
      },
    ],
    sources: ["《史记·夏本纪》", "《左传》", "二里头遗址考古报告"],
  },
  shang: {
    uprisings: [
      {
        name: "伊尹放太甲",
        startYear: -1579,
        endYear: -1571,
        brief: "太甲昏乱，伊尹摄政放于桐宫。",
        suppression: "以礼法训戒，三年后迎复位。",
        outcome: "商初政治秩序稳定，贤臣摄政成为典故。",
        source: "《史记·殷本纪》",
      },
      {
        name: "武王伐纣",
        startYear: -1048,
        endYear: -1046,
        brief: "周武王会盟诸侯，牧野一战破商。",
        suppression: "商军倒戈，纣自焚鹿台。",
        outcome: "商亡，西周建立。",
        source: "《史记·周本纪》",
      },
    ],
    inventions: [
      {
        name: "甲骨文",
        year: -1300,
        brief: "殷墟卜辞刻于龟甲兽骨，记事与占卜并用。",
        impact: "中国已知最早的成熟文字系统。",
        source: "殷墟甲骨文",
      },
      {
        name: "块范法青铜铸造",
        year: -1200,
        brief: "陶范分铸、合范浇铸大型礼器。",
        impact: "支撑礼制与军权，青铜文明达到高峰。",
        source: "《中国青铜器综论》",
      },
      {
        name: "马拉战车",
        year: -1200,
        brief: "车战成为贵族战争的核心。",
        impact: "改写作战方式与贵族军事组织。",
        source: "殷墟车马坑考古",
      },
    ],
    sources: ["《史记·殷本纪》", "《史记·周本纪》", "殷墟甲骨文"],
  },
  "xi-zhou": {
    uprisings: [
      {
        name: "三监之乱",
        startYear: -1042,
        endYear: -1039,
        brief: "管叔、蔡叔联武庚叛周。",
        suppression: "周公东征三年，诛管叔、放蔡叔。",
        outcome: "彻底平定殷旧地，封建秩序确立。",
        source: "《史记·周本纪》",
      },
      {
        name: "国人暴动",
        startYear: -841,
        endYear: -841,
        brief: "镐京国人逐厉王，宗室共理国政。",
        suppression: "周召共和，厉王流彘。",
        outcome: "中国历史有确切纪年之始（共和元年）。",
        source: "《史记·周本纪》",
      },
    ],
    inventions: [
      {
        name: "宗法封建",
        year: -1046,
        brief: "以血缘亲疏定分封与继承秩序。",
        impact: "确立此后数百年的政治结构与礼法。",
        source: "《礼记·王制》",
      },
      {
        name: "青铜铭文（金文）",
        year: -1000,
        brief: "礼器铸长篇铭文以纪功、册命。",
        impact: "史料价值极高，推动文字与礼制传播。",
        source: "《殷周金文集成》",
      },
    ],
    sources: ["《史记·周本纪》", "《礼记》", "《殷周金文集成》"],
  },
  chunqiu: {
    uprisings: [
      {
        name: "王子带之乱",
        startYear: -649,
        endYear: -635,
        brief: "周襄王弟王子带引戎翟攻王室。",
        suppression: "晋文公勤王，诛王子带。",
        outcome: "周王室赖诸侯而存，霸政格局强化。",
        source: "《史记·周本纪》",
      },
      {
        name: "骊姬之乱",
        startYear: -672,
        endYear: -651,
        brief: "晋献公宠骊姬，杀太子申生，逐重耳。",
        suppression: "重耳流亡十九年后归国即位。",
        outcome: "晋国内乱催生晋文公霸业。",
        source: "《史记·晋世家》",
      },
    ],
    inventions: [
      {
        name: "铁制农具与牛耕",
        year: -600,
        brief: "铁犁、铁锸逐步替代青铜农具。",
        impact: "提高耕作效率，推动人口与疆域扩张。",
        source: "《中国科学技术史·农学卷》",
      },
      {
        name: "《孙子兵法》",
        year: -500,
        brief: "孙武总结战争规律，形成系统军事理论。",
        impact: "奠定中国兵学体系，影响东亚战略思想。",
        source: "《孙子兵法》",
      },
      {
        name: "私学与诸子",
        year: -500,
        brief: "孔子聚徒讲学，墨家、名家继起。",
        impact: "士阶层兴起，百家争鸣由此发端。",
        source: "《史记·孔子世家》",
      },
    ],
    sources: ["《史记》", "《左传》", "《中国科学技术史》"],
  },
  zhanguo: {
    uprisings: [
      {
        name: "沙丘之变",
        startYear: -295,
        endYear: -295,
        brief: "赵武灵王废长立幼，被围于沙丘宫。",
        suppression: "宫变失败，饿死沙丘。",
        outcome: "赵国由盛转衰。",
        source: "《史记·赵世家》",
      },
      {
        name: "田单复齐",
        startYear: -279,
        endYear: -279,
        brief: "燕军据齐七十余城，田单守即墨。",
        suppression: "火牛阵破燕，迎襄王复位。",
        outcome: "齐复国而国力大损。",
        source: "《史记·田单列传》",
      },
    ],
    inventions: [
      {
        name: "商鞅变法",
        year: -356,
        brief: "废井田、开阡陌、行县制、奖军功。",
        impact: "农耕军功国家成型，秦统一制度基础奠定。",
        source: "《史记·商君列传》",
      },
      {
        name: "胡服骑射",
        year: -307,
        brief: "改深衣为胡服，建骑兵取代车兵。",
        impact: "中原军事体系的一次根本性变革。",
        source: "《史记·赵世家》",
      },
      {
        name: "都江堰",
        year: -256,
        brief: "李冰父子分水鱼嘴、飞沙堰、宝瓶口。",
        impact: "成都平原成为天府，秦得蜀而并天下。",
        source: "《史记·河渠书》",
      },
    ],
    sources: ["《史记》", "《战国策》", "《中国科学技术史》"],
  },
  qin: {
    uprisings: [
      {
        name: "陈胜吴广起义",
        startYear: -209,
        endYear: -208,
        brief: "大泽乡雨误期，斩木为兵揭竿而起。",
        suppression: "章邯率军镇压，败陈胜、项梁。",
        outcome: "首开平民起义，天下响应而秦亡。",
        source: "《史记·陈涉世家》",
      },
    ],
    inventions: [
      {
        name: "郡县制",
        year: -221,
        brief: "分天下为三十六郡，官吏由中央任免。",
        impact: "官僚王朝取代封建，影响两千年。",
        source: "《史记·秦始皇本纪》",
      },
      {
        name: "书同文 · 车同轨",
        year: -221,
        brief: "小篆、度量衡、车轨统一。",
        impact: "形成跨地域的国家认同与行政基础。",
        source: "《史记·秦始皇本纪》",
      },
      {
        name: "驰道与直道",
        year: -212,
        brief: "以咸阳为中心修驰道、九原直道。",
        impact: "军事机动与政令传达速度大幅提升。",
        source: "《史记·秦始皇本纪》",
      },
    ],
    sources: ["《史记·秦始皇本纪》", "《史记·陈涉世家》"],
  },
  "xi-han": {
    uprisings: [
      {
        name: "七国之乱",
        startYear: -154,
        endYear: -154,
        brief: "吴王刘濞等以「诛晁错、清君侧」起兵。",
        suppression: "周亚夫三月平叛，诛叛王。",
        outcome: "诸侯王势力大削，中央集权加强。",
        source: "《史记·吴王濞列传》",
      },
      {
        name: "巫蛊之祸",
        startYear: -91,
        endYear: -91,
        brief: "江充诬告太子行巫蛊，宫中大乱。",
        suppression: "太子自杀，后昭帝时平反。",
        outcome: "宫廷政治严重创伤，影响昭宣格局。",
        source: "《汉书·武五子传》",
      },
    ],
    inventions: [
      {
        name: "丝绸之路开通",
        year: -138,
        brief: "张骞首次出使西域，凿空之旅。",
        impact: "东西方物产、技术与宗教开始大规模交流。",
        source: "《史记·大宛列传》",
      },
      {
        name: "太初历",
        year: -104,
        brief: "改历以正月为岁首，定二十四节气。",
        impact: "确立此后两千年的农历基本框架。",
        source: "《汉书·律历志》",
      },
      {
        name: "《史记》",
        year: -91,
        brief: "司马迁著纪传体通史。",
        impact: "创立正史体例，成为史学源头。",
        source: "《史记·太史公自序》",
      },
      {
        name: "麻纸",
        year: -100,
        brief: "西汉麻纤维纸出现，书写材料变革。",
        impact: "为造纸术成熟与典籍传播奠基。",
        source: "《中国科学技术史·造纸卷》",
      },
    ],
    sources: ["《史记》", "《汉书》", "《中国科学技术史》"],
  },
  "dong-han": {
    uprisings: [
      {
        name: "党锢之祸",
        startYear: 166,
        endYear: 184,
        brief: "宦官两次禁锢士人，清议遭压制。",
        suppression: "灵帝诏令禁锢，士人遭屠杀流放。",
        outcome: "士人离心，东汉统治基础瓦解。",
        source: "《后汉书·党锢列传》",
      },
      {
        name: "黄巾起义",
        startYear: 184,
        endYear: 184,
        brief: "张角太平道三十六方同日起事。",
        suppression: "皇甫嵩、朱儁等率军镇压，长社之战火攻。",
        outcome: "起义失败，州郡拥兵自重，军阀割据开始。",
        source: "《后汉书·皇甫嵩传》",
      },
    ],
    inventions: [
      {
        name: "蔡伦改进造纸术",
        year: 105,
        brief: "用树皮、麻头、破布、渔网造纸。",
        impact: "纸张成为主要书写材料，文明传播成本骤降。",
        source: "《后汉书·蔡伦传》",
      },
      {
        name: "地动仪",
        year: 132,
        brief: "张衡制候风地动仪，测报地震方向。",
        impact: "古代地震观测的重要突破。",
        source: "《后汉书·张衡传》",
      },
      {
        name: "《说文解字》",
        year: 100,
        brief: "许慎系统分析汉字构造。",
        impact: "奠定文字学与训诂学基础。",
        source: "《说文解字·叙》",
      },
    ],
    sources: ["《后汉书》", "《中国科学技术史》"],
  },
  sanguo: {
    uprisings: [
      {
        name: "诸葛亮北伐",
        startYear: 228,
        endYear: 234,
        brief: "蜀汉六出祁山，与魏相持关中。",
        suppression: "司马懿坚壁清野，蜀军粮尽而退。",
        outcome: "蜀汉国力耗尽，北伐未竟。",
        source: "《三国志·诸葛亮传》",
      },
      {
        name: "淮南三叛",
        startYear: 255,
        endYear: 258,
        brief: "魏将王凌、毌丘俭、诸葛诞先后反司马昭。",
        suppression: "司马氏逐一平定，诛其一族。",
        outcome: "司马氏彻底控制魏政。",
        source: "《三国志·魏书》",
      },
    ],
    inventions: [
      {
        name: "木牛流马",
        year: 231,
        brief: "诸葛亮改进蜀道运输工具。",
        impact: "提升山地后勤能力，支撑长期北伐。",
        source: "《三国志·诸葛亮传》",
      },
      {
        name: "翻车（龙骨水车）",
        year: 230,
        brief: "马钧改进灌溉提水机械。",
        impact: "江南水田农业效率大幅提升。",
        source: "《三国志·魏书·马钧传》注引",
      },
      {
        name: "九品中正制",
        year: 220,
        brief: "按家世与品行评定人才等级。",
        impact: "重塑选官制度，形成门阀政治。",
        source: "《三国志·魏书·文帝纪》",
      },
    ],
    sources: ["《三国志》", "《中国科学技术史》"],
  },
  "xi-jin": {
    uprisings: [
      {
        name: "八王之乱",
        startYear: 291,
        endYear: 306,
        brief: "宗室诸王相争十六年。",
        suppression: "诸王互相攻伐，东海王越最后胜出。",
        outcome: "中原残破，胡族趁势起兵。",
        source: "《晋书·八王传》",
      },
      {
        name: "永嘉之乱",
        startYear: 311,
        endYear: 311,
        brief: "汉赵军攻破洛阳，怀帝被俘。",
        suppression: "晋军溃败，无暇组织反攻。",
        outcome: "西晋实质灭亡，衣冠南渡。",
        source: "《晋书·怀帝纪》",
      },
    ],
    inventions: [
      {
        name: "《禹贡地域图》与制图六体",
        year: 267,
        brief: "裴秀提出比例尺、方位、距离等制图原则。",
        impact: "中国古代地图学理论体系确立。",
        source: "《晋书·裴秀传》",
      },
      {
        name: "《晋律》",
        year: 268,
        brief: "简化律令，儒家伦理入法。",
        impact: "影响后世法典编纂。",
        source: "《晋书·刑法志》",
      },
    ],
    sources: ["《晋书》", "《中国科学技术史》"],
  },
  "dongjin-shiliuguo": {
    uprisings: [
      {
        name: "王敦之乱",
        startYear: 322,
        endYear: 324,
        brief: "王敦据上游两度举兵威逼朝廷。",
        suppression: "元帝、明帝调兵讨伐，王敦病死军中。",
        outcome: "东晋皇权受门阀掣肘。",
        source: "《晋书·王敦传》",
      },
      {
        name: "孙恩卢循起义",
        startYear: 399,
        endYear: 402,
        brief: "五斗米道徒起事，转战东南沿海。",
        suppression: "刘裕率军镇压，三战定浙东。",
        outcome: "东晋军队归刘裕，政局转向。",
        source: "《晋书·孙恩传》",
      },
    ],
    inventions: [
      {
        name: "兰亭雅集与行书",
        year: 353,
        brief: "王羲之作《兰亭集序》。",
        impact: "书法成为独立艺术高峰。",
        source: "《晋书·王羲之传》",
      },
      {
        name: "《搜神记》",
        year: 350,
        brief: "干宝辑录志怪故事。",
        impact: "志怪小说传统由此展开。",
        source: "《晋书·干宝传》",
      },
    ],
    sources: ["《晋书》", "《中国科学技术史》"],
  },
  nanbeichao: {
    uprisings: [
      {
        name: "六镇起义",
        startYear: 523,
        endYear: 530,
        brief: "北魏边镇军户因待遇与汉化失势起事。",
        suppression: "尔朱荣等镇压，北魏由此分裂为东西魏。",
        outcome: "关陇与六镇集团兴起，隋唐源流由此孕育。",
        source: "《魏书·肃宗纪》",
      },
      {
        name: "侯景之乱",
        startYear: 548,
        endYear: 552,
        brief: "侯景以数百骑渡江，攻陷建康。",
        suppression: "各路援军迟疑，陈霸先等最终平乱。",
        outcome: "江南士族重创，梁亡陈立。",
        source: "《梁书·侯景传》",
      },
    ],
    inventions: [
      {
        name: "均田制",
        year: 485,
        brief: "按人口授田，限制兼并。",
        impact: "北方经济恢复，为隋唐田制原形。",
        source: "《魏书·食货志》",
      },
      {
        name: "祖冲之圆周率",
        year: 480,
        brief: "求得π在3.1415926与3.1415927之间。",
        impact: "世界数学史千年领先。",
        source: "《南齐书·祖冲之传》",
      },
      {
        name: "《齐民要术》",
        year: 533,
        brief: "贾思勰系统总结北方农业生产。",
        impact: "现存最早完整农书之一。",
        source: "《齐民要术》",
      },
    ],
    sources: ["《魏书》", "《梁书》", "《中国科学技术史》"],
  },
  sui: {
    uprisings: [
      {
        name: "隋末民变",
        startYear: 612,
        endYear: 618,
        brief: "征高句丽与徭役激起山东、河南大乱。",
        suppression: "炀帝调兵镇压，关中失守后江都兵变。",
        outcome: "隋亡，李渊、窦建德、王世充并起。",
        source: "《隋书·炀帝纪》",
      },
      {
        name: "江都兵变",
        startYear: 618,
        endYear: 618,
        brief: "宇文化及率禁军弑炀帝。",
        suppression: "无人镇压，隋政权瓦解。",
        outcome: "隋亡，唐趁势入关。",
        source: "《隋书·炀帝纪》",
      },
    ],
    inventions: [
      {
        name: "科举制",
        year: 605,
        brief: "设进士科，以考试取士。",
        impact: "打破门阀垄断，重塑官僚与社会结构。",
        source: "《隋书·炀帝纪》",
      },
      {
        name: "大运河",
        year: 605,
        brief: "通济渠、邗沟、永济渠连通南北。",
        impact: "经济重心南移的动脉，漕运支撑统一。",
        source: "《隋书·炀帝纪》",
      },
      {
        name: "赵州桥",
        year: 595,
        brief: "李春建敞肩石拱桥。",
        impact: "桥梁工程领先世界千年。",
        source: "《中国科学技术史·桥梁卷》",
      },
    ],
    sources: ["《隋书》", "《中国科学技术史》"],
  },
  tang: {
    uprisings: [
      {
        name: "玄武门之变",
        startYear: 626,
        endYear: 626,
        brief: "李世民伏杀建成、元吉，夺取继承权。",
        suppression: "即位后稳定政局，汲取隋亡教训。",
        outcome: "开启贞观之治。",
        source: "《旧唐书·太宗纪》",
      },
      {
        name: "安史之乱",
        startYear: 755,
        endYear: 763,
        brief: "安禄山、史思明以讨杨国忠为名反于范阳。",
        suppression: "郭子仪、李光弼等八年平定，借回纥兵力。",
        outcome: "唐由盛转衰，藩镇、宦官、朋党相继坐大。",
        source: "《旧唐书·安禄山传》",
      },
      {
        name: "黄巢起义",
        startYear: 875,
        endYear: 884,
        brief: "黄巢转战大半个中国，攻陷长安。",
        suppression: "李克用、时溥等合围，黄巢败亡。",
        outcome: "唐室权威扫地，朱温篡唐。",
        source: "《旧唐书·黄巢传》",
      },
    ],
    inventions: [
      {
        name: "雕版印刷",
        year: 700,
        brief: "民间刻印历日、佛像与经卷。",
        impact: "知识复制成本降低，文化普及加速。",
        source: "《中国科学技术史·印刷卷》",
      },
      {
        name: "曲辕犁",
        year: 700,
        brief: "江南出现可调节深浅的曲辕犁。",
        impact: "水田耕作效率提高，经济重心南移。",
        source: "《中国科学技术史·农学卷》",
      },
      {
        name: "火药炼丹发现",
        year: 800,
        brief: "炼丹家记录硝、硫、炭混合燃烧。",
        impact: "为火药武器与近代化学奠基。",
        source: "《中国科学技术史·化学卷》",
      },
    ],
    sources: ["《旧唐书》", "《新唐书》", "《资治通鉴》"],
  },
  "wudai-shiguo": {
    uprisings: [
      {
        name: "契丹灭后晋",
        startYear: 947,
        endYear: 947,
        brief: "耶律德光南下入汴，后晋出帝降。",
        suppression: "刘知远据太原收拢晋军，重建后汉。",
        outcome: "中原无险可守，幽云长期入辽。",
        source: "《旧五代史·晋书》",
      },
      {
        name: "陈桥兵变",
        startYear: 960,
        endYear: 960,
        brief: "赵匡胤被拥立为帝，后周禅位。",
        suppression: "以和平方式接管开封，未发生重大战事。",
        outcome: "北宋建立，五代终结。",
        source: "《宋史·太祖纪》",
      },
    ],
    inventions: [
      {
        name: "官刻《九经》",
        year: 932,
        brief: "后唐冯道主持雕版印行儒家经典。",
        impact: "官方大规模印刷经籍的开始。",
        source: "《旧五代史·冯道传》",
      },
      {
        name: "火药用于攻城",
        year: 904,
        brief: "杨行密攻豫章用「飞火」焚城门。",
        impact: "火药由炼丹转向军事应用。",
        source: "《中国科学技术史·军事卷》",
      },
    ],
    sources: ["《旧五代史》", "《新五代史》", "《资治通鉴》"],
  },
  beisong: {
    uprisings: [
      {
        name: "王小波李顺起义",
        startYear: 993,
        endYear: 995,
        brief: "四川茶农因「均贫富」起事，攻占成都。",
        suppression: "官军入蜀镇压，李顺被杀。",
        outcome: "北宋调整蜀地赋税政策。",
        source: "《宋史·樊知古传》",
      },
      {
        name: "方腊起义",
        startYear: 1120,
        endYear: 1122,
        brief: "睦州帮源洞起事，迅速攻占东南数州。",
        suppression: "童贯率十五万军南下，擒方腊。",
        outcome: "东南残破，北宋国力再损。",
        source: "《宋史·童贯传》",
      },
    ],
    inventions: [
      {
        name: "活字印刷",
        year: 1040,
        brief: "毕昇创胶泥活字，可重复排版。",
        impact: "印刷效率跃升，知识传播进一步加速。",
        source: "《梦溪笔谈》",
      },
      {
        name: "指南针用于航海",
        year: 1100,
        brief: "《萍洲可谈》记舟师「夜观星，昼观日，阴观指南针」。",
        impact: "远洋航行成为可能，海上贸易兴盛。",
        source: "《萍洲可谈》",
      },
      {
        name: "火药武器定型",
        year: 1044,
        brief: "《武经总要》载三种火药配方与火器。",
        impact: "军事技术进入火药时代。",
        source: "《武经总要》",
      },
      {
        name: "交子",
        year: 1023,
        brief: "成都设益州交子务，官办纸币。",
        impact: "世界最早的纸币体系之一。",
        source: "《宋史·食货志》",
      },
    ],
    sources: ["《宋史》", "《梦溪笔谈》", "《武经总要》"],
  },
  "nansong-jin": {
    uprisings: [
      {
        name: "钟相杨幺起义",
        startYear: 1130,
        endYear: 1135,
        brief: "洞庭湖地区「等贵贱、均贫富」起义。",
        suppression: "岳飞率军水陆并进，破杨幺水寨。",
        outcome: "南宋巩固荆湖，岳家军成型。",
        source: "《宋史·岳飞传》",
      },
      {
        name: "李全之乱",
        startYear: 1217,
        endYear: 1231,
        brief: "山东红袄军首领李全反复叛降。",
        suppression: "宋军多次讨伐，李全死于扬州。",
        outcome: "淮东防线长期不稳。",
        source: "《宋史·李全传》",
      },
    ],
    inventions: [
      {
        name: "水密隔舱海船",
        year: 1200,
        brief: "船体分舱，一舱破损不致沉没。",
        impact: "远洋安全大幅提升，海上丝路繁盛。",
        source: "《中国科学技术史·航海卷》",
      },
      {
        name: "《数书九章》",
        year: 1247,
        brief: "秦九韶创大衍求一术（中国剩余定理）。",
        impact: "古代数学高峰之一。",
        source: "《数书九章》",
      },
      {
        name: "《洗冤集录》",
        year: 1247,
        brief: "宋慈系统总结法医检验方法。",
        impact: "世界最早系统法医学著作。",
        source: "《洗冤集录》",
      },
    ],
    sources: ["《宋史》", "《金史》", "《中国科学技术史》"],
  },
  yuan: {
    uprisings: [
      {
        name: "海都之乱",
        startYear: 1268,
        endYear: 1301,
        brief: "窝阔台系海都、察合台系笃哇联合抗元。",
        suppression: "忽必烈多次亲征，最终议和。",
        outcome: "西北边疆长期牵制元军。",
        source: "《元史·世祖纪》",
      },
      {
        name: "红巾军起义",
        startYear: 1351,
        endYear: 1368,
        brief: "韩山童、刘福通以白莲教起事。",
        suppression: "元军镇压，起义转入多支割据势力。",
        outcome: "朱元璋最终代元建明。",
        source: "《元史·顺帝纪》",
      },
    ],
    inventions: [
      {
        name: "行省制",
        year: 1260,
        brief: "设中书省与十个行中书省。",
        impact: "现代省级行政区划的直接源头。",
        source: "《元史·百官志》",
      },
      {
        name: "《授时历》",
        year: 1281,
        brief: "郭守敬定回归年365.2425日。",
        impact: "与现行公历周期相同，领先三百年。",
        source: "《元史·天文志》",
      },
      {
        name: "黄道婆棉纺织",
        year: 1295,
        brief: "从崖州学得棉纺技术，回松江推广。",
        impact: "棉布普及，民生衣料结构改变。",
        source: "《辍耕录》",
      },
    ],
    sources: ["《元史》", "《辍耕录》", "《中国科学技术史》"],
  },
  ming: {
    uprisings: [
      {
        name: "靖难之役",
        startYear: 1399,
        endYear: 1402,
        brief: "燕王朱棣以「清君侧」起兵夺位。",
        suppression: "建文军屡败，南京陷落，建文帝失踪。",
        outcome: "皇权转移，明成祖迁都北京。",
        source: "《明史·成祖纪》",
      },
      {
        name: "李自成起义",
        startYear: 1627,
        endYear: 1644,
        brief: "陕北灾荒，李自成转战中原，攻入北京。",
        suppression: "明军剿抚并用，最后山海关之战败于清军。",
        outcome: "明亡，清军入关。",
        source: "《明史·李自成传》",
      },
    ],
    inventions: [
      {
        name: "郑和下西洋",
        year: 1405,
        brief: "宝船队七下西洋，最远至东非。",
        impact: "海上朝贡贸易网络达到顶峰。",
        source: "《明史·郑和传》",
      },
      {
        name: "《永乐大典》",
        year: 1408,
        brief: "解缙等编成大型类书。",
        impact: "保存大量宋元以前文献。",
        source: "《明史·艺文志》",
      },
      {
        name: "一条鞭法",
        year: 1581,
        brief: "张居正推行赋役合并、折银征收。",
        impact: "白银货币化，税制向货币税转型。",
        source: "《明史·食货志》",
      },
      {
        name: "火器与《本草纲目》",
        year: 1596,
        brief: "神机营火器成型；李时珍完成药物学巨著。",
        impact: "军事与医学知识体系化。",
        source: "《明史·艺文志》",
      },
    ],
    sources: ["《明史》", "《明实录》", "《中国科学技术史》"],
  },
  qing: {
    uprisings: [
      {
        name: "三藩之乱",
        startYear: 1673,
        endYear: 1681,
        brief: "吴三桂、尚可喜、耿精忠反清。",
        suppression: "康熙调全国兵力围剿，先稳关中再取云南。",
        outcome: "中央集权巩固，台湾随后纳入版图。",
        source: "《清史稿·圣祖纪》",
      },
      {
        name: "白莲教起义",
        startYear: 1796,
        endYear: 1804,
        brief: "川楚陕白莲教大规模起事。",
        suppression: "清军与乡勇长期围剿，耗银两亿两。",
        outcome: "清王朝由盛转衰。",
        source: "《清史稿·仁宗纪》",
      },
      {
        name: "太平天国",
        startYear: 1851,
        endYear: 1864,
        brief: "洪秀全金田起义，定都天京。",
        suppression: "曾国藩湘军、李鸿章淮军与洋枪队合围。",
        outcome: "江南残破，地方督抚势力上升。",
        source: "《清史稿·文宗纪》",
      },
      {
        name: "义和团运动",
        startYear: 1899,
        endYear: 1901,
        brief: "扶清灭洋，八国联军入京。",
        suppression: "联军镇压，辛丑条约签订。",
        outcome: "清廷权威崩溃，新政与革命并行。",
        source: "《清史稿·德宗纪》",
      },
      {
        name: "辛亥革命",
        startYear: 1911,
        endYear: 1912,
        brief: "武昌新军起义，各省宣布独立，南北议和。",
        suppression: "北洋军攻汉口汉阳，后南北议和，清帝退位。",
        outcome: "清朝灭亡，中华民国建立，封建帝制终结。",
        source: "《清史稿·宣统纪》",
      },
    ],
    inventions: [
      {
        name: "《康熙字典》",
        year: 1716,
        brief: "张玉书等编成四万七千字字典。",
        impact: "汉字规范与科举标准统一。",
        source: "《康熙字典·序》",
      },
      {
        name: "军机处",
        year: 1729,
        brief: "雍正设军机房，后成中枢。",
        impact: "皇权高度集中，决策效率提升。",
        source: "《清史稿·职官志》",
      },
      {
        name: "《海国图志》",
        year: 1842,
        brief: "魏源提出「师夷长技以制夷」。",
        impact: "近代洋务与维新思想源头之一。",
        source: "《海国图志》",
      },
      {
        name: "铁路与电报",
        year: 1880,
        brief: "洋务派修唐胥铁路、设电报局。",
        impact: "近代交通通信体系起步。",
        source: "《清史稿·交通志》",
      },
      {
        name: "共和政体与《临时约法》",
        year: 1912,
        brief: "中华民国成立，颁布临时约法，确立三权分立。",
        impact: "亚洲第一个共和国，帝制从此不再具有合法性。",
        source: "《中华民国临时约法》",
      },
    ],
    sources: ["《清史稿》", "《清实录》", "《中国近代史》"],
  },
};

function containsMonth(
  item: { startYear: number; endYear: number; startMonth?: number; endMonth?: number },
  month: number,
): boolean {
  const start = toMonthIndex(item.startYear, item.startMonth ?? 1);
  const end = toMonthIndex(item.endYear, item.endMonth ?? 12);
  return start <= month && month <= end;
}

/** 当前月在位的君主；交接年按月份判断，多个重叠取最近即位者。 */
export function monarchAt(
  context: ChronicleContext | undefined,
  month: number,
): PeriodMonarch | null {
  const matches = (context?.monarchs ?? []).filter((monarch) => containsMonth(monarch, month));
  // 分裂期同月可能有多位君主（如唐与吐蕃、突厥）：优先取本期主朝君主，
  // 主朝内取最先即位者；全部在位者由 chronicle-stages 的 monarchsAt 列出。
  const primary = context?.primaryPolityId;
  const rank = (monarch: PeriodMonarch) =>
    monarch.polityId == null || monarch.polityId === primary ? 0 : 1;
  return (
    matches.sort(
      (a, b) =>
        rank(a) - rank(b) ||
        toMonthIndex(a.startYear, a.startMonth ?? 1) - toMonthIndex(b.startYear, b.startMonth ?? 1),
    )[0] ?? null
  );
}

/** 当前月仍在处置的暴乱（按起始月排序）。 */
export function activeUprisings(
  context: ChronicleContext | undefined,
  month: number,
): PeriodUprising[] {
  return (context?.uprisings ?? [])
    .filter((uprising) => containsMonth(uprising, month))
    .sort(
      (a, b) =>
        toMonthIndex(a.startYear, a.startMonth ?? 1) - toMonthIndex(b.startYear, b.startMonth ?? 1),
    );
}

/** 截至当前月已经出现、按年份倒序的发明。 */
export function inventionsAtOrBefore(
  context: ChronicleContext | undefined,
  month: number,
): PeriodInvention[] {
  return (context?.inventions ?? [])
    .filter((invention) => toMonthIndex(invention.year, invention.month ?? 1) <= month)
    .sort((a, b) => toMonthIndex(b.year, b.month ?? 1) - toMonthIndex(a.year, a.month ?? 1));
}
