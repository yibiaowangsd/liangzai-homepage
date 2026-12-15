import Link from "next/link";
import FocusDispatch from "./FocusDispatch";
import { newsListingHref } from "../news/navigation";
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
  const data = edition.data.slice(0, 4).map(({ slug, title, summary, category, source_name }) => ({
    slug, title, summary, source_name, category: Object.hasOwn(categories, category) ? categories[category] : category,
  }));
  return <FocusDispatch data={data} date={edition.edition_date} listing={listing} />;
}
