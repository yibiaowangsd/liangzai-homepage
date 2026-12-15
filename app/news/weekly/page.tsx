import Link from "next/link";
import { NEWS_API, categoryLabels } from "../news-api";
import PageIntro from "../../experience/PageIntro";
import "./weekly.css";

type WeeklyItem = { slug: string; title: string; summary: string; content: string; category: string; priority: "P1" | "P2" | "P3"; priority_reason: string; front_page: boolean; source_url: string; source_name: string };
type WeeklyReport = { date: string; period_start: string; summary: string; items: WeeklyItem[] };
const priorityLabels = { P1: "重大", P2: "重要", P3: "关注" };

export const metadata = { title: "每周回顾 · 王一彪", description: "每周五回顾七天实质进展，头版头条与各栏新闻分开呈现。" };

export default async function WeeklyPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const { date } = await searchParams;
  const url = new URL("/api/news/weekly", NEWS_API);
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) url.searchParams.set("date", date);
  let report: WeeklyReport | null = null;
  try {
    const response = await fetch(url, { cache: "no-store" });
    if (response.ok) report = (await response.json()).data;
  } catch { /* The empty state also covers an unavailable report service. */ }
  const sections = report ? [
    { label: "头版头条", items: report.items.filter(item => item.front_page) },
    ...Object.entries(categoryLabels).map(([category, label]) => ({ label, items: report.items.filter(item => !item.front_page && item.category === category) })).filter(section => section.items.length),
  ] : [];
  return <main id="main-content" className="newsroom weekly-report reading-page">
    <PageIntro
      title="每周回顾"
      actions={<>
        <Link href="/news">返回日报</Link>
        <Link href="/topics">专题追踪</Link>
        <Link className="news-subscribe-link" href="/news/subscribe">订阅日报与周报</Link>
      </>}
    />
    {report ? <>
      <section className="weekly-summary" aria-labelledby="weekly-period">
        <h2 id="weekly-period"><time dateTime={report.period_start.slice(0, 10)}>{report.period_start.slice(0, 10)}</time> — <time dateTime={report.date}>{report.date}</time></h2>
        <p>{report.summary}</p>
      </section>
      {sections.map(section => <section className="desk" key={section.label}>
        <header className="desk-head">
          <h2>{section.label}</h2>
          <span>{section.items.length} 条</span>
        </header>
        {section.items.toSorted((a, b) => a.priority.localeCompare(b.priority)).map(item => (
          <article className="weekly-event" key={item.slug} data-priority={item.priority}>
            <span className="weekly-priority">{item.priority}<small>{priorityLabels[item.priority]}</small></span>
            <div>
              {item.front_page && <p className="desk-kicker">{categoryLabels[item.category]}</p>}
              <h3><a href={item.source_url} target="_blank" rel="noreferrer">{item.title}</a></h3>
              <p>{item.summary}</p>
              <small>{item.priority_reason} · {item.source_name}</small>
              <details>
                <summary>展开解读</summary>
                <div className="article-body">
                  {item.content.split(/\n\s*\n/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}
                </div>
              </details>
            </div>
          </article>
        ))}
        {!section.items.length && <p className="weekly-empty">本周暂无头版头条。</p>}
      </section>)}
    </> : <section className="news-state"><h2>暂无周报</h2><p>请稍后再试，或先<Link href="/news">阅读日报</Link>。</p></section>}
  </main>;
}
