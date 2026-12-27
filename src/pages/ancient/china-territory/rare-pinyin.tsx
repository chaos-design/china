import type { ReactNode } from "react";
import { Fragment } from "react";

/**
 * 生僻字 / 奇异字注音：只覆盖本页人物名与古地名中确实难读的字，
 * 不引入全字表，也不给常见字加噪音。注音直接跟在名字后（如「逄(páng)」），
 * 对屏幕阅读器同样可读。
 */
export const RARE_PINYIN: Record<string, string> = {
  逄: "páng",
  浞: "zhuó",
  奭: "shì",
  姒: "sì",
  蠡: "lǐ",
  嚭: "pǐ",
  鞅: "yāng",
  羿: "yì",
  恬: "tián",
  祜: "hù",
  苻: "fú",
  颎: "jiǒng",
  伽: "jiā",
  炀: "yáng",
  瑭: "táng",
  煜: "yù",
  胤: "yìn",
  淹: "yān",
  拯: "zhěng",
  桧: "huì",
  邲: "bì",
  澶: "chán",
  郾: "yǎn",
  淝: "féi",
  陂: "bēi",
  鄱: "pó",
  镠: "liú",
  蕊: "ruǐ",
  昺: "bǐng",
  昶: "chǎng",
  湉: "tián",
  珅: "shēn",
  逖: "tì",
  嵇: "jī",
  羲: "xī",
  邕: "yōng",
  箕: "jī",
  纣: "zhòu",
  逡: "qūn",
  奂: "huàn",
  亶: "dǎn",
  瞀: "mào",
  颛: "zhuān",
  顼: "xū",
  蚩: "chī",
  涿: "zhuō",
  狁: "yǔn",
  玁: "xiǎn",
  獯: "xūn",
  鬻: "yù",
  匐: "fú",
  霍: "huò",
  胥: "xū",
  祁: "qí",
  禅: "chán",
  衍: "yǎn",
  翰: "hàn",
  皋: "gāo",
  鲗: "jué",
  匍: "pú",
  鄯: "shàn",
  阗: "tián",
  龟: "qiū",
  兹: "cí",
};

/** 名字中的生僻字读音（按出现顺序去重，不再重复原字）。 */
export function rarePinyinOf(text: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const char of text) {
    const pinyin = RARE_PINYIN[char];
    if (pinyin && !seen.has(char)) {
      seen.add(char);
      result.push(pinyin);
    }
  }
  return result;
}

/** 带注音的名字：每个生僻字后紧跟其注音（小字、不折行），如「逄(páng)」；
 *  多个生僻字各注各的，紧跟在对应字后，不集中在末尾。 */
export function RareName({ name }: { name: string }): ReactNode {
  const seen = new Set<string>();
  return (
    <>
      {Array.from(name).map((char, i) => {
        const pinyin = RARE_PINYIN[char];
        if (pinyin && !seen.has(char)) {
          seen.add(char);
          return (
            <Fragment key={`${char}-${i}`}>
              {char}
              <span className="tch-pinyin-inline">{pinyin}</span>
            </Fragment>
          );
        }
        return <Fragment key={`c-${i}`}>{char}</Fragment>;
      })}
    </>
  );
}
