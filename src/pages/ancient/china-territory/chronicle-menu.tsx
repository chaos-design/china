import { useEffect, useState } from "react";

import { cn } from "../../../lib/utils";
import { referencesFor } from "./chronicle-references";
import { EVENT_COLORS, FIGURE_COLORS } from "./chronicle-stages";
import { CHRONICLE_ERAS, CHRONICLE_PERIODS, periodsOfEra } from "./registry";
import {
  type ChronicleEra,
  type ChroniclePolity,
  ERA_COLORS,
  ERA_LABELS,
  FIGURE_STANCE_LABELS,
} from "./types";

/**
 * 左侧朝代编年：按时代分组的 20 期列表，当前期朱色高亮。
 * 顶部在两个视图间切换：
 *  - 编年：每期可展开 details（概要 / 都城 / 政权战争数 / 可跳转文献来源）
 *  - 图例：所有地图图示与 BC/AD 注释
 * 整列可收起为「编年目录」chip；时代分组可单独折叠。
 */

const STORAGE_KEY = "territory-chronicle-menu-open";

type MenuTab = "chronicle" | "legend";

interface ChronicleMenuProps {
  periodIndex: number;
  /** 本期政权（图例中按政权色排列，与地图 / 君主条同色）；缺省则只显示通用图例。 */
  polities?: readonly ChroniclePolity[];
  onSelect: (index: number) => void;
}

/** 由 id 反查全表下标（registry 顺序即编年顺序）。 */
function globalIndex(id: string): number {
  return CHRONICLE_PERIODS.findIndex((period) => period.id === id);
}

/** 图例深链：?legend=1 直接打开图例页，便于分享「颜色怎么读」。 */
function readInitialTab(): MenuTab {
  if (typeof window === "undefined") return "chronicle";
  return new URLSearchParams(window.location.search).get("legend") === "1" ? "legend" : "chronicle";
}

/** 默认展开：首次进入即看到全部朝代编年；仅当用户显式收起（存 "0"）才保持收起。 */
function readStoredOpen(): boolean {
  if (typeof window === "undefined") return true;
  // 图例 / 目录深链需要展开才看得见，直接以展开状态进入。
  const params = new URLSearchParams(window.location.search);
  if (params.get("legend") === "1" || params.get("menu") === "1") return true;
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== "0";
  } catch {
    return true;
  }
}

const LEGEND_ITEMS = [
  { glyph: "★", text: "都城 / 陪都（主都为实心朱色星）" },
  { glyph: "⚔", text: "战场（交叉双刀；脉冲环表示正在交战）" },
  { glyph: "▲", text: "起义军起事策源地" },
  { glyph: "▦", text: "城墙＝长城 / 边墙 / 界壕（夯土基座 + 垛口虚线）" },
  { glyph: "◆", text: "关隘 / 渡口" },
  { glyph: "◎", text: "都护府 / 将军辖区 / 都司" },
  { glyph: "■", text: "寨堡 / 炮台 / 边镇" },
  { glyph: "↗", text: "淡墨箭头＝进攻方，水青箭头＝防守方" },
  { glyph: "◇", text: "朱/紫虚线环＝起义军或割据地盘" },
  {
    glyph: "◇",
    text: "州府治所与隶属据《中国历史地图集》及正史地理志；虚线辖区仅为示意，放大到 6 级才显示",
  },
  { glyph: "▱", text: "灰虚线＝旧疆（已割让 / 已失）" },
  { glyph: "┄", text: "紫虚线＝藩属羁縻（非实控）" },
];

export function ChronicleMenu({ periodIndex, polities = [], onSelect }: ChronicleMenuProps) {
  const [open, setOpen] = useState(readStoredOpen);
  const [tab, setTab] = useState<MenuTab>(readInitialTab);
  const [collapsedEras, setCollapsedEras] = useState<ReadonlySet<ChronicleEra>>(() => new Set());
  const [expandedPeriod, setExpandedPeriod] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, open ? "1" : "0");
    } catch {
      // localStorage 不可用时静默降级
    }
  }, [open]);

  if (!open) {
    return (
      <button
        type="button"
        className="tch-menu-toggle"
        aria-expanded={false}
        onClick={() => setOpen(true)}
      >
        ☰ 朝代编年
      </button>
    );
  }

  const toggleEra = (era: ChronicleEra) => {
    setCollapsedEras((current) => {
      const next = new Set(current);
      if (next.has(era)) next.delete(era);
      else next.add(era);
      return next;
    });
  };

  return (
    <aside className="tch-menu" aria-label="朝代编年">
      <header className="tch-menu-head">
        <span>朝代编年</span>
        <div className="tch-menu-tabs" role="tablist" aria-label="目录视图">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "chronicle"}
            className={cn(tab === "chronicle" && "is-active")}
            onClick={() => setTab("chronicle")}
          >
            编年
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "legend"}
            className={cn(tab === "legend" && "is-active")}
            onClick={() => setTab("legend")}
          >
            图例
          </button>
        </div>
        <button
          type="button"
          className="tch-menu-collapse"
          aria-expanded={true}
          aria-label="关闭朝代编年"
          onClick={() => setOpen(false)}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
            <path
              d="M3.5 3.5l9 9M12.5 3.5l-9 9"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              fill="none"
            />
          </svg>
        </button>
      </header>

      {tab === "legend" ? (
        <div className="tch-menu-legend" role="tabpanel" aria-label="图例说明">
          <h3 className="tch-legend-title">本期政权色</h3>
          <ul className="tch-legend-swatches">
            {polities.map((polity) => (
              <li key={polity.id}>
                <i aria-hidden="true" style={{ background: polity.color }} />
                <span>{polity.name}</span>
              </li>
            ))}
          </ul>
          <h3 className="tch-legend-title">事件与阶段色</h3>
          <ul className="tch-legend-swatches">
            <li>
              <i aria-hidden="true" style={{ background: EVENT_COLORS.uprising }} />
              <span>起义 / 民变（进程由起事到败亡或改朝）</span>
            </li>
            <li>
              <i aria-hidden="true" style={{ background: EVENT_COLORS.war }} />
              <span>战争推进（战役阶段）</span>
            </li>
            <li>
              <i aria-hidden="true" style={{ background: EVENT_COLORS.transition }} />
              <span>朝代更替（起事 → 成军 → 立政 → 代立）</span>
            </li>
            <li>
              <i aria-hidden="true" style={{ background: EVENT_COLORS.territory }} />
              <span>疆域阶段（扩张 / 鼎盛 / 收缩）</span>
            </li>
          </ul>
          <h3 className="tch-legend-title">人物立场色</h3>
          <ul className="tch-legend-swatches">
            {(["loyal", "treacherous", "notable"] as const).map((stance) => (
              <li key={stance}>
                <i aria-hidden="true" style={{ background: FIGURE_COLORS[stance] }} />
                <span>{FIGURE_STANCE_LABELS[stance]}</span>
              </li>
            ))}
          </ul>
          <h3 className="tch-legend-title">地图符号</h3>
          <ul>
            {LEGEND_ITEMS.map((item) => (
              <li key={item.glyph}>
                <i aria-hidden="true">{item.glyph}</i>
                <span>{item.text}</span>
              </li>
            ))}
          </ul>
          <p className="tch-menu-legend-note">
            <b>BC</b>（Before Christ）＝公元前、<b>AD</b>（Anno Domini）＝公元后；无公元 0 年，BC
            1（西汉哀帝元寿二年）之后即 AD 1（汉平帝元始元年）。按连续月份计时，起点 BC 2070-01。
          </p>
          <p className="tch-menu-legend-note">
            朱色菱形刻度＝起义至新朝之间的交错期；灰蓝色虚线刻度＝战役。
          </p>
        </div>
      ) : (
        <nav aria-label="历代编年">
          {CHRONICLE_ERAS.map((era) => {
            const periods = periodsOfEra(era);
            const collapsed = collapsedEras.has(era);
            const hasCurrent = periods.some((period) => globalIndex(period.id) === periodIndex);
            return (
              <section
                key={era}
                className={cn("tch-era-group", hasCurrent && "is-current-era")}
                data-era={era}
              >
                <button
                  type="button"
                  className="tch-era-title"
                  aria-expanded={!collapsed}
                  onClick={() => toggleEra(era)}
                  style={{ ["--era-color" as string]: ERA_COLORS[era] }}
                >
                  <span>{ERA_LABELS[era]}</span>
                  <i aria-hidden="true">{collapsed ? "▸" : "▾"}</i>
                </button>
                {collapsed ? null : (
                  <ul className="tch-era-list">
                    {periods.map((period) => {
                      const index = globalIndex(period.id);
                      const isCurrent = index === periodIndex;
                      const expanded = expandedPeriod === period.id;
                      const capital = period.polities
                        .flatMap((polity) => polity.capitals)
                        .find((item) => item.kind === "main")?.name;
                      return (
                        <li key={period.id}>
                          <div className="tch-menu-row">
                            <button
                              type="button"
                              className={cn("tch-menu-item", isCurrent && "is-current")}
                              aria-current={isCurrent ? "true" : undefined}
                              onClick={() => onSelect(index)}
                            >
                              <span className="tch-menu-name">{period.display ?? period.name}</span>
                              <span className="tch-menu-years">{period.yearLabel}</span>
                              <span className="tch-menu-meta">
                                {period.polities.length > 1
                                  ? `${period.polities.length} 政权 · `
                                  : ""}
                                {period.wars.length} 战
                              </span>
                            </button>
                            <button
                              type="button"
                              className="tch-menu-info"
                              aria-expanded={expanded}
                              aria-label={`${period.display ?? period.name} 展开详情与文献`}
                              onClick={() => setExpandedPeriod(expanded ? null : period.id)}
                            >
                              {expanded ? "▴" : "▾"}
                            </button>
                          </div>
                          {expanded ? (
                            <div className="tch-menu-period-detail">
                              <p>{period.summary}</p>
                              <p className="tch-menu-detail-meta">
                                {capital ? `都：${capital}` : "都城无考"} · {period.polities.length}{" "}
                                政权 · {period.wars.length} 战
                              </p>
                              <h4>参考文献 · 直达原文</h4>
                              <ul>
                                {referencesFor(period.id).map((ref) => (
                                  <li key={ref.title}>
                                    <a href={ref.url} target="_blank" rel="noreferrer">
                                      <em>{ref.kind}</em> {ref.title}
                                    </a>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            );
          })}
        </nav>
      )}
    </aside>
  );
}
