/**
 * 朝代交替的「交错期」：从起义 / 篡位 / 统一战争开始，到新朝代真正建立，
 * 中间往往有数年乃至数十年的多政权并存。过去时间轴只有相邻的朝代色带，
 * 看起来像「起义结束即换新朝」；这里把这些过渡段显式标出来。
 *
 * year 为交错起点（负数 = 公元前），endYear 为新朝代站稳的年份。
 * 只取史籍有明确记载且能说明「交错」的节点，不为凑数编造。
 */
export interface Interregnum {
  year: number;
  endYear: number;
  label: string;
  detail: string;
}

export const INTERREGNUMS: readonly Interregnum[] = [
  {
    year: -1600,
    endYear: -1600,
    label: "夏商交替",
    detail: "鸣条之战后商汤代夏，夏遗民与方国仍并存数年",
  },
  {
    year: -1046,
    endYear: -1041,
    label: "商周交替",
    detail: "牧野之战商亡，武王分封、周公东征平三监之乱后周室才稳",
  },
  {
    year: -770,
    endYear: -750,
    label: "西周→春秋",
    detail: "平王东迁，王室东迁后的数十年周郑交质、诸侯渐强",
  },
  {
    year: -453,
    endYear: -403,
    label: "春秋→战国",
    detail: "三家分晋而周天子命为诸侯，韩赵魏与旧晋、田齐并存五十余年",
  },
  {
    year: -230,
    endYear: -221,
    label: "战国→秦",
    detail: "秦灭六国九年，韩赵魏楚燕齐依次而亡，战国与秦并行至最后",
  },
  {
    year: -209,
    endYear: -202,
    label: "秦末起义·楚汉相争",
    detail: "陈胜吴广起于大泽乡，秦亡后楚怀王、项羽、刘邦并立，至刘邦称帝凡八年",
  },
  {
    year: 9,
    endYear: 25,
    label: "两汉之交·新莽",
    detail: "王莽代汉建新，绿林赤眉并起，更始政权与刘秀并存，东汉直到 25 年才立",
  },
  {
    year: 184,
    endYear: 220,
    label: "黄巾起义·群雄割据",
    detail: "黄巾乱后州牧拥兵，汉室名存实亡，至曹丕代汉才进入三国",
  },
  {
    year: 263,
    endYear: 280,
    label: "三国→西晋",
    detail: "魏灭蜀、司马炎代魏，吴仍据江南，至 280 年晋灭吴方统一",
  },
  {
    year: 311,
    endYear: 317,
    label: "永嘉之乱·东晋",
    detail: "洛阳陷落、西晋亡，北方十六国与江东晋室南北并立",
  },
  {
    year: 577,
    endYear: 589,
    label: "南北朝→隋",
    detail: "北周灭北齐统一北方，杨坚代周后仍有后梁、陈朝，至 589 年灭陈",
  },
  {
    year: 611,
    endYear: 618,
    label: "隋末民变·李唐",
    detail: "瓦岗、窦建德、王世充并起，李渊入长安称帝时隋炀帝尚在江都",
  },
  {
    year: 875,
    endYear: 907,
    label: "黄巢起义·朱温篡唐",
    detail: "黄巢转战半壁、唐廷名存实亡，藩镇割据三十余年才由朱温代唐",
  },
  {
    year: 960,
    endYear: 979,
    label: "陈桥兵变·宋统一",
    detail: "赵匡胤黄袍加身时北汉、南唐、后蜀仍在，至 979 年灭北汉才基本统一",
  },
  {
    year: 1127,
    endYear: 1138,
    label: "靖康之变·南宋",
    detail: "徽钦二帝北狩，张邦昌、刘豫伪政权与南宋、金、西夏多年并立",
  },
  {
    year: 1351,
    endYear: 1368,
    label: "红巾军起义·明朝",
    detail: "韩山童、刘福通起事，红巾军、陈友谅、张士诚与元廷并立十余年",
  },
  {
    year: 1627,
    endYear: 1644,
    label: "明末民变·清入关",
    detail: "陕北民变起，李自成、张献忠与明清三方拉锯，明亡后南明仍延续",
  },
];
