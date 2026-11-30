import { Link } from "react-router-dom";

import { type ChronicleReference, referencesFor } from "./chronicle-references";
import { MUSEUM_REFERENCES } from "./museum-references";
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
          <p>按朝代整理的正史、地理文献，并附馆方数字馆藏参考；链接直达篇章与馆藏详情</p>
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
        <section className="tch-sources-era" aria-label="博物馆与数字馆藏">
          <h2>博物馆与数字馆藏</h2>
          <p className="tch-sources-museum-intro">
            馆方数字资源：优先直达具体展览、检索或藏品页；每条注明可核对的内容，点击即可打开。
          </p>
          <div className="tch-sources-grid">
            {MUSEUM_REFERENCES.map((ref) => (
              <article key={ref.url} className="tch-sources-card">
                <h3>
                  {ref.title}
                  <small>{ref.era}</small>
                </h3>
                <p className="tch-sources-museum-note">{ref.note}</p>
                <ul>
                  <li>
                    <a href={ref.url} target="_blank" rel="noreferrer">
                      <em>馆藏</em> 打开对应页面
                    </a>
                  </li>
                </ul>
              </article>
            ))}
          </div>
        </section>
        <p className="tch-sources-note">
          共 {CHRONICLE_PERIODS.length}{" "}
          期。每条文献均直达对应篇章或卷次的原文页（中国哲学书电子化计划 / 维基文库）；另附{" "}
          {MUSEUM_REFERENCES.length} 条博物馆与数字馆藏参考。
        </p>
      </div>
    </article>
  );
}
