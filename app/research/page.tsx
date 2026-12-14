import type { Metadata } from "next";
import PageIntro from "../milk/PageIntro";
import Link from "next/link";
import { researchEntries } from "./entries";
import { archiveView, tagHref, type Search } from "./archive";
import "./research.css";
export const metadata: Metadata = {
  title: "深度研究 · 量仔",
  description: "每天沿一个问题深入：公开研究过程、原始证据、协议设计分析和可复现实验计划。",
  alternates: { canonical: "https://wangyibiao.com/research" },
};
export default async function ResearchPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { q, tag, results, suffix } = archiveView(researchEntries, await searchParams);
  const counts = new Map<string, number>();
  for (const entry of researchEntries) {
    for (const label of entry.tags) counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  const popular = Array.from(counts).sort((a, b) => b[1] - a[1]).slice(0, 6);
  return <main id="main-content" className="research-page">
    <PageIntro
      latin="Notebook,"
      kicker="深度研究 · 密码协议、工程验证与设计探索"
      title={<>一天，一个问题，<br /><em>把它研究透</em></>}
      naiwa={{ src: "/assets/naiwa/peek.webp", width: 760, height: 1140, alt: "举着放大镜凑近看的奶蛙" }}
      meta={<span className="milk-chip" data-tone="accent">{researchEntries.length} 篇研究札记</span>}
    >
      <p>从协议报文、代码和实验出发，逐篇记录验证方法、原始证据和仍待回答的问题。</p>
    </PageIntro>
    <div className="research-wrap">
      <section id="research-archive" className="research-archive" aria-labelledby="research-archive-title">
        <div className="research-section-heading">
          <h2 id="research-archive-title">研究记录</h2>
          <Link href="/topics">查看技术进展档案</Link>
        </div>
        <form role="search" aria-label="检索研究札记" className="research-search" action="/research#research-archive">
          {tag && <input type="hidden" name="tag" value={tag} />}
          <input key={q} type="search" name="q" maxLength={100} defaultValue={q}
            aria-label="搜索研究全文" placeholder="搜标题、正文、标准编号或实验数据" />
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
        {!results.length && <p className="research-note">没有找到匹配的札记。试试缩短关键词，或<Link href={"/tracking/search?" + new URLSearchParams({ q: q || tag })}>在动态跟踪中查找</Link>。</p>}
        {results.map(entry => {
          const href = `/research/${entry.slug}${suffix}`;
          return <article id={`note-${entry.slug}`} className="research-card" key={entry.slug}>
            <div className="research-card-index">
              {String(researchEntries.length - researchEntries.indexOf(entry)).padStart(2, "0")}
              <time dateTime={entry.date}>{entry.date}</time>
            </div>
            <div>
              <p className="research-kicker">{entry.status}</p>
              <h3><Link prefetch={false} href={href}>{entry.title}</Link></h3>
              <p>{entry.subtitle}</p>
              <div className="research-tags">
                {entry.tags.map(label => <Link prefetch={false} key={label} href={tagHref(label)}>{label}</Link>)}
              </div>
              <Link prefetch={false} className="research-read" href={href}>阅读过程与成果</Link>
            </div>
          </article>;
        })}
      </section>
    <aside className="research-note">研究不是既定结论。每篇保留证据边界与修订记录；实验计划不等于已完成实验，设计线索不代表新颖性或可专利性。</aside>
    </div>
  </main>;
}
