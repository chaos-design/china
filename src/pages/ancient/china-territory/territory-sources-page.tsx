import { Link } from "react-router-dom";

import { CHRONICLE_REFERENCES, type ChronicleReference } from "./chronicle-references";
import { CHRONICLE_ERAS, CHRONICLE_PERIODS, periodsOfEra } from "./registry";
import "./territory-chronicle.css";
import { ERA_COLORS, ERA_LABELS } from "./types";

/** 文献来源总览：按时代铺开各朝可跳转的史籍 / 地理文献 / 文物机构。 */
export function TerritorySourcesPage() {
  return (
    <article className="tch-sources-root">
      <header className="tch-sources-header">
        <div>
          <h1>历代文献来源</h1>
          <p>按朝代整理的正史、地理文献与文物机构入口，点击即可跳转查阅</p>
        </div>
        <Link className="tch-sources-back" to="/china/territory-chronicle">
          ← 返回沙盘
        </Link>
      </header>
      <div className="tch-sources-body">
        {CHRONICLE_ERAS.map((era) => (
          <section key={era} className="tch-sources-era" aria-label={ERA_LABELS[era]}>
            <h2 style={{ color: ERA_COLORS[era] }}>{ERA_LABELS[era]}</h2>
            <div className="tch-sources-grid">
              {periodsOfEra(era).map((period) => (
                <article key={period.id} className="tch-sources-card">
                  <h3>
                    {period.display ?? period.name}
                    <small>{period.yearLabel}</small>
                  </h3>
                  <ul>
                    {(CHRONICLE_REFERENCES[period.id] ?? []).map((ref: ChronicleReference) => (
                      <li key={ref.title}>
                        <a href={ref.url} target="_blank" rel="noreferrer">
                          <em>{ref.kind}</em> {ref.title}
                        </a>
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </section>
        ))}
        <p className="tch-sources-note">
          共 {CHRONICLE_PERIODS.length}{" "}
          期。正史全文来自公开维基文库，机构链接指向国家博物馆、故宫博物院、国家图书馆等官网检索入口。
        </p>
      </div>
    </article>
  );
}
