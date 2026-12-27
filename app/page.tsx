import type { Metadata } from "next";
import RotorPlate from "./studio/RotorPlate";
import Link from "next/link";
import { Suspense } from "react";
import { getSiteLanguage } from "./i18n/site-language";
import { locales } from "./i18n/locales";
import { researchEntries } from "./research/entries";
import { getSelection, selectionQuery } from "./pqc-arsenal/catalog";
import ExperimentSketch from "./studio/ExperimentSketch";
import HomeDispatch from "./studio/HomeDispatch";
import "./studio/home.css";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, messages } = await getSiteLanguage();
  const { title, description, siteName } = messages.home.metadata;
  const url = "https://wangyibiao.com/";
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName, locale: locales[locale].openGraph, type: "website" },
  };
}

const references = ["algorithms", "products", "performance", "policies"];
const examples = ([
  ["ml-kem", "768"],
  ["ml-dsa", "65"],
  ["slh-dsa", "128s", "sha2"],
] as const).map(([id, variant, presetHash]) => {
  const selection = getSelection(id, variant, presetHash);
  const { item, hash, selected } = selection;
  const name = [item.name, item.id === "slh-dsa" ? hash.toUpperCase() : "", selected.variant].filter(Boolean).join("-");
  return { id, name, href: "/pqc-practice/index.html?" + selectionQuery(selection), selected };
});

// Short headlines for the index. The original title and permalink stay with the article.
const indexCopy: Record<string, { title: string; deck?: string }> = {
  "tls-certificate-signature-layers": {
    title: "证书用 ML-DSA，握手用 ECDSA",
    deck: "看一眼证书上的签名算法，能判断服务器用什么签了握手报文吗？我换了四组证书，逐条核对了 40 次 TLS 连接。",
  },
  "tls-exporter-resumption": { title: "TLS 会话恢复后，信道绑定值变了" },
  "mtls-directional-cert-compression": { title: "双向 TLS 的证书压缩，得分两个方向看" },
  "pqc-intermediate-rollover": { title: "预存中间 CA 后，首次握手少传了 3,997 字节" },
  "age-pq-random-access": { title: "从 age 加密备份里读出 4 个字节" },
};

export default async function Home() {
  const { locale, messages: { chrome, home } } = await getSiteLanguage();
  const labels = chrome.destinations;
  const [beforeName, afterName] = home.intro.split("{author}");
  const numbers = new Intl.NumberFormat(locale);
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });
  return (
    <main id="main-content" className="notes-home">
      <div className="home-cover">
        <section className="site-width home-hero" aria-labelledby="home-title">
          <div className="home-intro">
            <h1 id="home-title">{home.title}</h1>
            <p className="home-description">
              {beforeName}<Link href="/about" prefetch={false} title={labels["/about"].name}>{home.author}</Link>{afterName}
            </p>
            <div className="home-actions">
              <Link prefetch={false} href="/visual">{labels["/visual"].name}</Link>
              <a href="/pqc-practice">{home.lab}</a>
            </div>
          </div>
          <RotorPlate labels={{ rotor: home.rotor, turn: home.turn, wheel: home.wheel }} />
        </section>
      </div>

      <div id="projects" className="site-width home-spread">
        <section id="research" aria-labelledby="research-heading">
          <header className="home-heading">
            <h2 id="research-heading">{home.research}</h2>
            <Link prefetch={false} href="/research">{home.allResearch}</Link>
          </header>
          <ol className="home-list studies">
            {researchEntries.slice(0, 5).map((entry, index) => {
              const copy = indexCopy[entry.slug];
              return (
                <li key={entry.slug}>
                  <Link href={"/research/" + entry.slug} prefetch={false}>
                    <div className="home-meta">
                      <time dateTime={entry.date}>{dates.format(new Date(entry.date))}</time>
                      {index === 0 && <span lang="zh-CN">{entry.tags.slice(0, 2).join(" · ")}</span>}
                    </div>
                    <h3 lang="zh-CN">{copy?.title ?? entry.title}</h3>
                    {index === 0 && <p lang="zh-CN">{copy?.deck ?? entry.subtitle}</p>}
                  </Link>
                </li>
              );
            })}
          </ol>
        </section>
        <section id="lab" aria-labelledby="lab-heading">
          <header className="home-heading">
            <h2 id="lab-heading">{labels["/pqc-practice"].name}</h2>
            <Link prefetch={false} href="/pqc-arsenal">{labels["/pqc-arsenal"].name}</Link>
          </header>
          <ul className="home-experiments">
            {examples.map(({ id, name, href }) => (
              <li key={id}>
                <a href={href}>
                  <ExperimentSketch id={id} />
                  <span><strong>{home.tasks[id]}</strong><code>{name}</code></span>
                  <span className="go" aria-hidden="true">↗</span>
                </a>
              </li>
            ))}
          </ul>
          <details className="home-compare">
            <summary>{home.experiment}</summary>
            <table className="home-params" aria-label={home.experiment}>
              <thead><tr><th scope="col">{home.params.algorithm}</th><th scope="col">{home.params.publicKey}</th><th scope="col">{home.params.output}</th></tr></thead>
              <tbody>{examples.map(({ id, selected, name, href }) => (
                <tr key={id}>
                  <th scope="row"><a href={href}>{name}</a></th>
                  <td>{numbers.format(selected.publicKey)} B</td>
                  <td>{numbers.format(selected.output)} B</td>
                </tr>
              ))}</tbody>
            </table>
          </details>
        </section>

        <section id="morning" aria-labelledby="news-heading">
          <header className="home-heading">
            <h2 id="news-heading">{home.morning.title}</h2>
            <div className="home-brief-links">
              <Link prefetch={false} href="/news#focus">{home.focus}</Link>
              <Link prefetch={false} href="/news">{home.allNews}</Link>
            </div>
          </header>
          <Suspense fallback={<p className="home-notice" role="status">{home.morning.loading}</p>}>
            <HomeDispatch dates={dates} />
          </Suspense>
        </section>

        <section className="references" aria-labelledby="resources-heading">
          <header className="home-heading">
            <h2 id="resources-heading"><Link href="/tracking/algorithms">{labels["/tracking/algorithms"].name}</Link></h2>
            <Link href="/knowledge">{labels["/knowledge"].name}</Link>
          </header>
          <nav className="home-references" aria-labelledby="resources-heading">
            {references.map((key, i) => <Link href={"/tracking/" + key} key={key} prefetch={false}>{home.links[i]}</Link>)}
          </nav>
          {(["/naiwa-certificate", "/research/tlcp-benchmark", "/topics", "/notebook"] as const).map(href =>
            <Link className="home-resource" href={href} key={href} prefetch={false}>
              <strong>{labels[href].name}</strong>
              <span aria-hidden="true">↗</span>
            </Link>
          )}
        </section>
      </div>
    </main>
  );
}
