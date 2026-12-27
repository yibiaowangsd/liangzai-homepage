import Link from "next/link";
import FocusDispatch from "./FocusDispatch";
import { newsListingHref } from "../news/navigation";
import { getFeaturedNews } from "../news/news-api";
import { getSiteLanguage } from "../i18n/site-language";
import index from "../topics/topic-index.json";

// Link directly to local summaries when the live news service cannot respond.
const archive = index.topics.flatMap(topic =>
  topic.events.slice(0, 3).map(event => ({
    title: event.title, date: event.date, slug: event.slug, topic: topic.name,
    href: `/topics/${topic.slug}#event-${event.id}`,
  })),
).sort((a, b) => b.date.localeCompare(a.date))
  .filter((item, i, all) => all.findIndex(other => other.slug === item.slug) === i)
  .slice(0, 3);

export default async function HomeDispatch({ dates }: { dates: Intl.DateTimeFormat }) {
  const { messages } = await getSiteLanguage();
  const copy = messages.home.morning;
  const categories: Record<string, string> = messages.chrome.categories;
  const edition = await getFeaturedNews(4, AbortSignal.timeout(2500)).catch(() => null);
  if (!edition?.data?.length) return (
    <>
      <p className="home-notice">{copy.unavailable}</p>
      <ol className="home-list">
        {archive.map(item => <li key={item.slug}>
          <Link prefetch={false} href={item.href}>
            <div className="home-meta">
              <time dateTime={item.date}>{dates.format(new Date(item.date))}</time>
              <span lang="zh-CN">{item.topic}</span>
            </div>
            <h3 lang="zh-CN">{item.title}</h3>
          </Link>
        </li>)}
      </ol>
    </>
  );
  const listing = newsListingHref({ page: 1, date: edition.edition_date || undefined });
  const data = edition.data.slice(0, 4).map(({ slug, title, summary, category, source_name }) => ({
    slug, title, summary, source_name, category: Object.hasOwn(categories, category) ? categories[category] : category,
  }));
  const date = edition.edition_date;
  const label = date && Number.isFinite(Date.parse(date)) ? dates.format(new Date(date)) : date;
  return <FocusDispatch data={data} date={date} dateLabel={label} listing={listing} />;
}
