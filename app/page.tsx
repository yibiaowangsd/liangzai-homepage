import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { getSiteLanguage } from "./i18n/site-language";
import { locales } from "./i18n/locales";
import { researchEntries } from "./research/entries";
import { getSelection, selectionQuery } from "./pqc-arsenal/catalog";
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
const examples = [
  getSelection("ml-kem", "768"),
  getSelection("ml-dsa", "65"),
  getSelection("slh-dsa", "128s", "sha2"),
];

export default async function Home() {
  const { locale, messages: { chrome, home } } = await getSiteLanguage();
  const labels = chrome.destinations;
  const numbers = new Intl.NumberFormat(locale);
  return (
    <main id="main-content" className="site-width notes-home">
      <section className="home-hero" aria-labelledby="home-title">
        <div className="home-intro">
          <p className="home-eyebrow" lang="en">Cryptography Notes</p>
          <h1 id="home-title">{home.title}</h1>
          <p className="home-description">{home.intro}</p>
          <div className="home-actions">
            <Link prefetch={false} href="/research/tlcp-benchmark">{labels["/research/tlcp-benchmark"].name}</Link>
            <Link prefetch={false} href="/notebook">{labels["/notebook"].name}</Link>
          </div>
        </div>
        <Image unoptimized className="home-lattice" src="/assets/lattice.svg" width="530" height="338" alt="" priority />
      </section>

      <div className="home-spread">
        <section id="research" aria-labelledby="research-heading">
          <header className="home-heading">
            <h2 id="research-heading">{home.research}</h2>
            <Link prefetch={false} href="/research">{home.allResearch}</Link>
          </header>
          <ol className="home-list">
            {researchEntries.slice(0, 4).map(entry => (
              <li key={entry.slug}>
                <Link href={"/research/" + entry.slug} prefetch={false}>
                  <div className="home-meta">
                    <time dateTime={entry.date}>{entry.date.replaceAll("-", ".")}</time>
                    <span lang="zh-CN">{entry.tags[0]}</span>
                  </div>
                  <h3 lang="zh-CN">{entry.title}</h3>
                </Link>
              </li>
            ))}
          </ol>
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
            <HomeDispatch />
          </Suspense>
        </section>
      </div>

      <div id="projects" className="home-spread home-tools">
        <section aria-labelledby="resources-heading">
          <header className="home-heading">
            <h2 id="resources-heading"><Link href="/tracking">{labels["/tracking"].name}</Link></h2>
            <Link href="/knowledge">{labels["/knowledge"].name}</Link>
          </header>
          <nav className="home-references" aria-labelledby="resources-heading">
            {references.map((key, i) => <Link href={"/tracking/" + key} key={key} prefetch={false}>{home.links[i]}</Link>)}
          </nav>
          {(["/topics", "/pqc-arsenal", "/naiwa-certificate"] as const).map(href =>
            <Link className="home-resource" href={href} key={href} prefetch={false}>
              <strong>{labels[href].name}</strong>
              <span>{labels[href].description}</span>
            </Link>
          )}
        </section>
        <section id="noon" aria-labelledby="lab-heading">
          <header className="home-heading">
            <h2 id="lab-heading">{labels["/pqc-practice"].name}</h2>
            <a href="/pqc-practice">{home.lab}</a>
          </header>
          <table className="home-params">
            <caption>{home.experiment}</caption>
            <thead><tr><th scope="col">{home.params.algorithm}</th><th scope="col">{home.params.publicKey}</th><th scope="col">{home.params.output}</th></tr></thead>
            <tbody>{examples.map(selection => {
              const { item, selected, hash } = selection;
              const name = [item.name, item.id === "slh-dsa" ? hash.toUpperCase() : "", selected.variant].filter(Boolean).join("-");
              return <tr key={item.id}>
                <th scope="row"><a href={"/pqc-practice/index.html?" + selectionQuery(selection)}>{name}</a></th>
                <td>{numbers.format(selected.publicKey)} B</td>
                <td>{numbers.format(selected.output)} B</td>
              </tr>;
            })}</tbody>
          </table>
        </section>
      </div>
    </main>
  );
}
