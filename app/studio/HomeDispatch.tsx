import Link from "next/link";
import { newsListingHref, newsStoryHref } from "../news/navigation";
import { getFeaturedNews } from "../news/news-api";
import { getSiteLanguage } from "../i18n/site-language";

export default async function HomeDispatch() {
  const { messages } = await getSiteLanguage();
  const copy = messages.home.morning;
  const categories: Record<string, string> = messages.chrome.categories;
  const edition = await getFeaturedNews(4, AbortSignal.timeout(2500)).catch(() => null);
  if (!edition?.data?.length) return (
    <p className="home-notice">{copy.unavailable} <Link prefetch={false} href="/news">{copy.newsLink}</Link></p>
  );
  const listing = newsListingHref({ page: 1, date: edition.edition_date || undefined });
  return (
    <ol className="home-list">
      {edition.data.slice(0, 4).map(item => (
        <li key={item.slug}>
          <Link prefetch={false} href={newsStoryHref(item.slug, listing)}>
            <div className="home-meta">
              {edition.edition_date && <time dateTime={edition.edition_date}>{edition.edition_date.replaceAll("-", ".")}</time>}
              <span>{Object.hasOwn(categories, item.category) ? categories[item.category] : item.category}</span>
              {item.source_name && <small lang="zh-CN">{item.source_name}</small>}
            </div>
            <h3 lang="zh-CN">{item.title}</h3>
          </Link>
        </li>
      ))}
    </ol>
  );
}
