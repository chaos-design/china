import { Link } from "react-router-dom";

import { type ChronicleReference, referencesFor } from "./chronicle-references";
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
                    {referencesFor(period.id).map((ref: ChronicleReference) => (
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
          期。每条均直达对应篇章或卷次的原文页，来源为中国哲学书电子化计划与维基文库；不含书首页、机构首页或检索页。
        </p>
      </div>
    </article>
  );
}
