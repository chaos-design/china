import { Link } from "react-router-dom";

import { DATA_CAVEATS, ERA_BIBLIOGRAPHY, GENERAL_BIBLIOGRAPHY } from "./chronicle-bibliography";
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
        <Link className="tch-sources-back" to="/territory/territory-chronicle">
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
                          <em>{ref.kind}</em> {ref.author}
                          {ref.title}
                        </a>
                        <span className="tch-sources-locator">{ref.locator} · 直达原文</span>
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </section>
        ))}
        <section className="tch-sources-era" aria-label="参考书目">
          <h2>参考书目 · 近人研究与工具书</h2>
          <p className="tch-sources-museum-intro">
            书名、作者、出版者与出版年据通行版本著录；卷册 /
            图幅定位可复核，未能核对原书页码者标「待核」，不虚构页码。
          </p>
          <div className="tch-sources-grid tch-biblio-grid">
            {CHRONICLE_ERAS.map((era) => (
              <article key={`biblio-${era}`} className="tch-biblio-card">
                <h3>
                  {ERA_LABELS[era]}
                  <small>专门研究</small>
                </h3>
                <ul>
                  {ERA_BIBLIOGRAPHY[era].map((entry) => (
                    <li key={`${entry.author}-${entry.title}`}>
                      <strong>
                        {entry.author}《{entry.title}》
                      </strong>
                      <span>
                        {entry.publisher}，{entry.year} · {entry.locator}
                        {entry.status === "pending" ? "（版次待核）" : ""}
                      </span>
                      <em>{entry.usage}</em>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
            <article className="tch-biblio-card">
              <h3>
                通用工具书
                <small>全站</small>
              </h3>
              <ul>
                {GENERAL_BIBLIOGRAPHY.map((entry) => (
                  <li key={`${entry.author}-${entry.title}`}>
                    <strong>
                      {entry.author}《{entry.title}》
                    </strong>
                    <span>
                      {entry.publisher}，{entry.year} · {entry.locator}
                      {entry.status === "pending" ? "（版次待核）" : ""}
                    </span>
                    <em>{entry.usage}</em>
                  </li>
                ))}
              </ul>
            </article>
          </div>
        </section>

        <section className="tch-sources-era" aria-label="待考与缺失说明">
          <h2>待考与缺失说明</h2>
          <ul className="tch-sources-caveats">
            {DATA_CAVEATS.map((caveat) => (
              <li key={caveat.topic}>
                <strong>{caveat.topic}</strong>
                <span>{caveat.note}</span>
              </li>
            ))}
          </ul>
        </section>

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
          {MUSEUM_REFERENCES.length} 条博物馆与数字馆藏参考，
          {GENERAL_BIBLIOGRAPHY.length + Object.values(ERA_BIBLIOGRAPHY).flat().length}{" "}
          条近人论著与工具书（书目信息可复核，页码未核者标「待核」）。
        </p>
      </div>
    </article>
  );
}
