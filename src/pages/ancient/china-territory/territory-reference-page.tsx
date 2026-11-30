import { Link } from "react-router-dom";

import { formatYearMonth } from "./chronicle-time";
import { CHRONICLE_ERAS, CHRONICLE_PERIODS, periodsOfEra } from "./registry";
import "./territory-chronicle.css";
import { ERA_COLORS, ERA_LABELS } from "./types";

/**
 * 朝代总览参考页：把 20 期按编年铺开，每朝一张卡（年代 / 都城 / 疆域要点 /
 * 战争数），点卡片直接跳回沙盘对应月份。与沙盘共用数据注册表和样式前缀。
 */
export function TerritoryReferencePage() {
  return (
    <article className="tch-ref-root">
      <header className="tch-ref-header">
        <div>
          <h1>历代疆域总览</h1>
          <p>20 期按编年铺开 · 点任一朝代进入卫星沙盘的对应时刻</p>
        </div>
        <Link className="tch-ref-back" to="/china/territory-chronicle">
          ← 返回沙盘
        </Link>
      </header>
      <div className="tch-ref-body">
        {CHRONICLE_ERAS.map((era) => (
          <section key={era} className="tch-ref-era" aria-label={ERA_LABELS[era]}>
            <h2 style={{ color: ERA_COLORS[era] }}>
              {ERA_LABELS[era]}
              <small>{periodsOfEra(era).length} 期</small>
            </h2>
            <div className="tch-ref-grid">
              {periodsOfEra(era).map((period) => {
                const capital = period.polities
                  .flatMap((polity) => polity.capitals)
                  .find((item) => item.kind === "main")?.name;
                const date = formatYearMonth({ year: period.startYear, month: 1 });
                return (
                  <Link
                    key={period.id}
                    className="tch-ref-card"
                    to={`/china/territory-chronicle?date=${encodeURIComponent(date)}`}
                  >
                    <span className="tch-ref-card-top">
                      <strong>{period.display ?? period.name}</strong>
                      <em>{period.yearLabel}</em>
                    </span>
                    <span className="tch-ref-card-meta">
                      {capital ? `都：${capital}` : "都城无考"} · {period.polities.length} 政权 ·{" "}
                      {period.wars.length} 战
                    </span>
                    <p>{period.summary}</p>
                    <span className="tch-ref-card-more">进入沙盘 →</span>
                  </Link>
                );
              })}
            </div>
          </section>
        ))}
        <p className="tch-ref-note">
          共 {CHRONICLE_PERIODS.length}{" "}
          期。所有疆域边界为据谭其骧《中国历史地图集》概化的示意范围，非实测边界。
        </p>
      </div>
    </article>
  );
}
