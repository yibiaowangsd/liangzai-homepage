import { notFound } from "next/navigation";
import PageIntro from "../../experience/PageIntro";
import Link from "next/link";
import TopicDesk from "../TopicDesk";
import index from "../topic-index.json";
import { researchEntries } from "../../research/entries";
import { topicsForStory } from "../../../news/topics.js";
import { topicReferences } from "../references";
import "../topics.css";
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const topic = index.topics.find(item => item.slug === slug);
  return { title: `${topic?.name || "专题"} · 专题追踪`, description: topic?.description };
}
export default async function TopicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const topic = index.topics.find(item => item.slug === slug);
  if (!topic) notFound();
  const reference = topicReferences[topic.slug];
  const related = researchEntries.filter(entry =>
    topicsForStory({ title: entry.title, summary: entry.subtitle, tags: entry.tags })
      .some(item => item.slug === topic.slug),
  ).slice(0, 3);
  return <main id="main-content" className="dossier-page reading-page">
    <PageIntro
      title={topic.name}
      back={<><Link href="/topics">全部专题</Link><span>{topic.category}</span></>}
      actions={<>
        <span>{topic.events.length} 项进展</span>
        <span>收录至 <time dateTime={index.throughDate}>{index.throughDate}</time></span>
      </>}
    >
      <p>{topic.description}</p>
    </PageIntro>
    <TopicDesk topic={topic}>
      {reference && <Link href={`/tracking/${reference}`}>标准与协议资料</Link>}
      {related.length > 0 && <div className="dossier-research">
        <h2>相关研究</h2>
        {related.map(entry => <Link key={entry.slug} prefetch={false} href={`/research/${entry.slug}`}>{entry.title}</Link>)}
      </div>}
    </TopicDesk>
  </main>;
}
