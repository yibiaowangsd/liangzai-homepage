import type { Metadata } from "next";
import Link from "next/link";
import PageIntro from "../experience/PageIntro";
import TopicDesk from "./TopicDesk";
import index from "./topic-index.json";
import "./topics.css";

export const metadata: Metadata = {
  title: "专题追踪 · 王一彪",
  description: "按算法与协议追踪相关新闻，查看原始报告、研究和验证记录。",
};

export default function TopicsPage() {
  // The overview needs revision keys for unread counts, not every archived article.
  const summaries = index.topics.map(({ slug, name, category, description, sources, events }) => {
    const first = events[0];
    return {
      slug, name, category, description, sources,
      latest: first ? { slug: first.slug, title: first.title, date: first.date } : null,
      events: events.map(({ id, version }) => ({ id, version })),
    };
  });
  return <main id="main-content" className="dossier-page reading-page">
    <PageIntro
      title="专题追踪"
      actions={<>
        <span>收录至 <time dateTime={index.throughDate}>{index.throughDate}</time></span>
        <Link href="/news">前沿新闻</Link>
        <Link href="/tracking/algorithms">技术资料</Link>
      </>}
    />
    <TopicDesk summaries={summaries} />
  </main>;
}
