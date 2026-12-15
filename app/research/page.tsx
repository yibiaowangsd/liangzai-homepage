import type { Metadata } from "next";
import PageIntro from "../experience/PageIntro";
import Link from "next/link";
import { researchEntries } from "./entries";
import { archiveView, tagHref, type Search } from "./archive";
import "./research.css";
export const metadata: Metadata = {
  title: "深度研究 · 王一彪",
  description: "围绕密码算法与协议设计，记录研究过程、原始证据和实验方法。",
  alternates: { canonical: "https://wangyibiao.com/research" },
};
export default async function ResearchPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { q, tag, results, suffix } = archiveView(researchEntries, await searchParams);
  const counts = new Map<string, number>();
  for (const entry of researchEntries) {
    for (const label of entry.tags) counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  const popular = Array.from(counts).sort((a, b) => b[1] - a[1]).slice(0, 6);
  return <main id="main-content" className="research-page reading-page">
    <PageIntro
      title="深度研究"
      actions={<><span>{researchEntries.length} 篇研究</span><Link href="/research/tlcp-benchmark">TLCP 握手时延对比</Link><Link href="/topics">专题追踪</Link><Link href="/knowledge">知识库</Link><Link href="/notebook">研究手记</Link></>}
    />
    <div className="research-wrap">
      <section id="research-archive" className="research-archive" aria-label="研究记录">
        <form role="search" aria-label="检索研究札记" className="research-search" action="/research#research-archive">
          {tag && <input type="hidden" name="tag" value={tag} />}
          <input key={q} type="search" name="q" maxLength={100} defaultValue={q}
            aria-label="搜索研究全文" placeholder="搜索标题、正文或标准编号" />
          <button type="submit">搜索</button>
        </form>
        <nav className="research-filters" aria-label="常用研究标签">
          <Link href="/research#research-archive" aria-current={!suffix ? "page" : undefined}>全部</Link>
          {popular.map(([label, count]) => (
            <Link key={label} prefetch={false} href={tagHref(label)} aria-current={tag === label ? "page" : undefined}>
              {label} <span>{count}</span>
            </Link>
          ))}
        </nav>
        {suffix && <p className="research-results">
          {tag && <strong>{tag} · </strong>}{q && <>“{q}” · </>}{results.length} 篇匹配
          <Link href="/research#research-archive">清除筛选</Link>
        </p>}
        {!results.length && <p className="research-note">没有找到匹配的札记。试试缩短关键词，或<Link href={"/tracking/search?" + new URLSearchParams({ q: q || tag })}>在技术资料中查找</Link>。</p>}
        {results.map(entry => {
          const href = `/research/${entry.slug}${suffix}`;
          return <article id={`note-${entry.slug}`} className="research-card" key={entry.slug}>
            <div className="research-card-index">
              <time dateTime={entry.date}>{entry.date}</time>
            </div>
            <div>
              <h2><Link prefetch={false} href={href}>{entry.title}</Link></h2>
              <p>{entry.subtitle}</p>
              <p className="research-kicker">{entry.status}</p>
              <div className="research-tags">
                {entry.tags.map(label => <Link prefetch={false} key={label} href={tagHref(label)}>{label}</Link>)}
              </div>
            </div>
          </article>;
        })}
      </section>
    </div>
  </main>;
}
