import type { ReactNode } from "react";

/**
 * 生僻字注音：在该字**后面直接补拼音**（不重复该字本身）。
 * 只收录本页出现的罕见字，命中就注音，未命中原样输出。
 * 注：坤（八卦，常见）与 渐（jiān/jiàn 随语境多音）不在此列，避免误注。
 */
const PINYIN: Record<string, string> = {
  虢: "guó",
  釜: "fǔ",
  巽: "xùn",
  蛊: "gǔ",
  诳: "kuáng",
  戾: "lì",
  睢: "suī",
  攸: "yōu",
  曳: "yè",
};

export function annotatePinyin(text: string): ReactNode {
  const nodes: ReactNode[] = [];
  let key = 0;
  for (const char of text) {
    const reading = PINYIN[char];
    if (reading) {
      nodes.push(
        <span key={key++}>
          {char}
          <i className="sunzi-py">{reading}</i>
        </span>,
      );
    } else {
      nodes.push(char);
    }
  }
  return nodes;
}
