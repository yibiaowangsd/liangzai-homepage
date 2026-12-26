import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import SaveNote from "../../notebook/SaveNote";
import { coverStory } from "../keyword-cover";
import StoryImage from "../StoryImage";
import { topicsForStory } from "../../../news/topics.js";
import { newsListingHref, newsStoryHref, parseNewsContext, type NewsSearchParams } from "../navigation";
import { editionPosition } from "../reading";
import { newsEditionDate } from "../../../public/assets/news-search.js";
import {
  categoryLabels,
  formatNewsDate,
  getNewsDetail,
  getNewsEditions,
  parseTags,
  type NewsItem,
} from "../news-api";

function NewsBody({ content }: { content: string }) {
  const lines = content.split(/\r?\n/);
  const blocks: ReactNode[] = [];
  let bullets: string[] = [];
  let paragraph: string[] = [];

  const flushParagraph = () => {
    if (!paragraph.length) return;
    blocks.push(<p key={"paragraph-" + blocks.length}>{paragraph.join(" ")}</p>);
    paragraph = [];
  };

  const flushBullets = () => {
    if (!bullets.length) return;
    const items = bullets;
    bullets = [];
    blocks.push(
      <ul key={"list-" + blocks.length}>
        {items.map((item, index) => <li key={index}>{item}</li>)}
      </ul>,
    );
  };

  lines.forEach((raw, index) => {
    const line = raw.trim();
    if (!line) {
      flushParagraph();
      flushBullets();
      return;
    }
    if (line.startsWith("- ")) {
      flushParagraph();
      bullets.push(line.slice(2));
      return;
    }
    flushBullets();
    if (line.startsWith("### ")) {
      flushParagraph();
      blocks.push(<h3 key={index}>{line.slice(4)}</h3>);
    } else if (line.startsWith("## ")) {
      flushParagraph();
      blocks.push(<h2 key={index}>{line.slice(3)}</h2>);
    } else if (line.startsWith("# ")) {
      flushParagraph();
      blocks.push(<h2 key={index}>{line.slice(2)}</h2>);
    } else {
      paragraph.push(line);
    }
  });
  flushBullets();
  flushParagraph();

  return <div className="article-body">{blocks}</div>;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const item = await getNewsDetail((await params).slug);
  return item ? { title: `${item.title} · 前沿新闻`, description: item.summary || undefined } : { title: "新闻未找到 · 前沿新闻" };
}

export default async function NewsDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<NewsSearchParams>;
}) {
  const { slug } = await params;
  const item = await getNewsDetail(slug);
  if (!item?.content) notFound();

  // Keep the 404 check in the page probe, but resolve edition navigation
  // only during the actual render, when category and date are available.
  return <Article item={{ ...item, content: item.content }} context={parseNewsContext(await searchParams)} />;
}

async function Article({ item, context }: {
  item: NewsItem & { content: string };
  context: ReturnType<typeof parseNewsContext>;
}) {
  const listingHref = newsListingHref(context);
  const editionDate = newsEditionDate(item.published_at);
  const readingCategory = context.category === item.category ? context.category : undefined;
  const editionHref = newsListingHref({ page: 1, category: readingCategory, date: editionDate || undefined });
  const edition = editionDate ? await getNewsEditions(1, 1, readingCategory, editionDate).catch(() => null) : null;
  const position = editionPosition(edition?.data.find(value => value.date === editionDate), item.slug, readingCategory);

  const previousStory = position?.previous;
  const nextStory = position?.next;
  const relatedTopics = topicsForStory(item);
  const tags = parseTags(item.tags);
  const isFlash = item.category === "flash";
  const readingMinutes = Math.max(1, Math.ceil(item.content.replace(/\s/g, "").length / 350));

  return (
    <main id="main-content" className={isFlash ? "article-page article-flash" : "article-page"}>
      <article className="article-shell">
        <header className="article-header">
          <Link prefetch={false} className="article-back" href={listingHref}>返回前沿新闻</Link>
          <span className="article-kicker">{categoryLabels[item.category] || item.category}</span>
          <h1>{item.title}</h1>
          <div className="article-byline">
            <time dateTime={item.published_at}>日报日期 · {formatNewsDate(item.published_at)}</time>
            <span>{item.source_name || "原始来源"}</span>
            <span>约 {readingMinutes} 分钟阅读</span>
            {tags.map((tag) => <i key={tag}>{tag}</i>)}
            <SaveNote href={newsStoryHref(item.slug, "/news")} title={item.title} />
          </div>
          <div className="article-reading-start">
            {!isFlash && <figure className="article-hero-image">
              <StoryImage item={coverStory(item)} eager />
            </figure>}
            <div className="article-takeaway">
              {item.summary && <p className="article-deck">{item.summary}</p>}
              <p className="article-date-note">{isFlash ? "原始发布日期见正文。" : "原始发布日期见正文。原文编译与「量仔观察」分别呈现。"}</p>
            </div>
          </div>
        </header>

        <div className="article-layout">
          <NewsBody content={item.content} />
          <footer className="article-source">
            <h2>{isFlash ? "原始来源" : "原文与编译说明"}</h2>
            <p>{item.source_name || "原始来源"}</p>
            {item.source_url && (
              <a href={item.source_url} target="_blank" rel="noreferrer">
                阅读原文
              </a>
            )}
            <p>
              {isFlash ? "快讯摘录了原始资料中的主要事实。" : "正文根据原始资料编译，较长的原文保留主要事实与论证。"}
            </p>
          </footer>
          {relatedTopics.length > 0 && <nav className="article-topic-links" aria-label="相关专题"><strong>专题追踪</strong>{relatedTopics.map(topic => <Link prefetch={false} key={topic.slug} href={`/topics/${topic.slug}`}>{topic.name}</Link>)}</nav>}
          <nav className="article-reading-nav" aria-label="本期连续阅读">
            <Link prefetch={false} className="article-edition-return" href={editionHref}>
              <span>返回本期{position && <b> · {position.number} / {position.total}</b>}</span>
              <small>{editionDate}{readingCategory ? ` · ${categoryLabels[readingCategory]}` : " · 全部新闻"}</small>
            </Link>
            {previousStory && <Link className="article-previous-story" prefetch={false} href={newsStoryHref(previousStory.slug, editionHref)}>
              <span>上一篇 · {categoryLabels[previousStory.category] || previousStory.category}</span>
              <strong>{previousStory.title}</strong>
            </Link>}
            {nextStory && <Link className="article-next-story" prefetch={false} href={newsStoryHref(nextStory.slug, editionHref)}>
              <span>下一篇 · {categoryLabels[nextStory.category] || nextStory.category}</span>
              <strong>{nextStory.title}</strong>
            </Link>}
          </nav>
        </div>
      </article>
    </main>
  );
}
