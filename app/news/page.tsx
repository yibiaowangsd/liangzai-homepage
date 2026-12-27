import Link from "next/link";
import type { Metadata } from "next";
import { coverStory } from "./keyword-cover";
import StoryImage from "./StoryImage";
import NewsFocus from "./NewsFocus";
import NewsDatePicker from "./NewsDatePicker";
import NewsCategoryMenu from "./NewsCategoryMenu";
import PageIntro from "../experience/PageIntro";
import { newsListingHref, newsStoryHref, parseNewsContext, type NewsSearchParams } from "./navigation";
import {
  categoryLabels,
  coreCategories,
  getNewsEditions,
  parseTags,
  type NewsItem,
} from "./news-api";

export const metadata: Metadata = {
  title: "前沿新闻 · 王一彪",
  description:
    "每日关注后量子算法、抗量子迁移、抗量子协议、标准动态、网络安全、AI 前沿与 NGCC 公钥征集。",
};

function TopicDesk({
  category, items, listingHref, first,
}: {
  category: string;
  items: NewsItem[];
  listingHref: string;
  first: boolean;
}) {
  if (!items.length) return null;
  const flash = category === "flash";
  return (
    <section className={flash ? "desk flash-desk" : "desk"} id={category}>
      <header className="desk-head">
        <h2>{categoryLabels[category] || category}</h2>
        <span>{items.length} 条</span>
      </header>
      <ol className={flash ? "flash-list" : "news-list"}>
        {items.map((item, index) => {
          const href = newsStoryHref(item.slug, listingHref);
          const lead = first && index === 0 && !flash;
          const tags = parseTags(item.tags);
          const priority = tags.find(tag => /^P[123]·/.test(tag));
          return (
            <li key={item.slug}>
              <article className={lead ? "news-row news-lead" : "news-row"}>
                <div>
                  <h3><Link prefetch={false} href={href}>{item.title}</Link></h3>
                  {item.summary && <p>{item.summary}</p>}
                  <div className="news-row-meta">
                    <span>{item.source_name || "原始来源"}</span>
                    {priority && <strong>{priority}</strong>}
                    {lead && tags.filter(tag => tag !== priority).slice(0, 4).map(tag => <span key={tag}>{tag}</span>)}
                  </div>
                </div>
                {!flash && <Link className="news-thumbnail" prefetch={false} href={href}
                  aria-label={"阅读：" + item.title}>
                  <StoryImage item={coverStory(item)} eager={lead} />
                </Link>}
              </article>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

// vinext calls the page once to probe it and again to render it. Keep I/O in
// the child so a dated listing never fetches an extra, unfiltered latest issue.
export default function NewsPage(props: { searchParams: Promise<NewsSearchParams> }) {
  return <NewsListing {...props} />;
}

async function NewsListing({
  searchParams,
}: {
  searchParams: Promise<NewsSearchParams>;
}) {
  const params = await searchParams;
  const { page: requestedPage, category, date } = parseNewsContext(params);

  let payload: Awaited<ReturnType<typeof getNewsEditions>> | null = null;
  let failed = false;

  try {
    payload = await getNewsEditions(requestedPage, 1, category, date);
  } catch {
    failed = true;
  }

  const editions = payload?.data || [];
  const meta = payload?.meta || {
    page: 1,
    pageSize: 1,
    totalDays: 0,
    totalPages: 1,
  };
  const newest = editions[0];
  const availableDates = meta.dates || editions.map(edition => edition.date);
  const selectedDate = newest?.date || date;
  const editionCategories = newest
    ? [...coreCategories, ...Object.keys(newest.topics).filter((key) => !coreCategories.includes(key as (typeof coreCategories)[number]))]
    : [...coreCategories];
  const availableSections = (category ? [category] : editionCategories).filter(key => newest?.topics[key]?.length);
  const makeHref = (pageNumber: number, nextCategory = category) =>
    newsListingHref({ page: pageNumber, category: nextCategory });
  const listingHref = newsListingHref({ page: meta.page, category, date });
  const categoryHref = (nextCategory?: string) => newsListingHref({ page: 1, category: nextCategory, date: date || (meta.page > 1 ? selectedDate : undefined) });

  const paginationPages = Array.from(
    { length: meta.totalPages },
    (_, index) => index + 1,
  ).filter((pageNumber) => Math.abs(pageNumber - meta.page) <= 2);

  return (
    <main id="main-content" className="newsroom reading-page">
      <PageIntro
        title="前沿新闻"
        actions={<>
          <Link prefetch={false} href="/news/weekly">每周回顾</Link>
          <Link prefetch={false} href="/topics">专题追踪</Link>
          <Link prefetch={false} className="news-subscribe-link" href={category ? `/news/subscribe?category=${encodeURIComponent(category)}` : "/news/subscribe"}>订阅日报</Link>
        </>}
      />

      <section className="news-toolbar" aria-label="前沿新闻导航">
        {!failed && selectedDate ? (
          <nav className="news-day-controls" aria-label="本期日期与日刊切换">
            <Link prefetch={false} href={makeHref(Math.max(meta.page - 1, 1))} aria-label="查看较新一天" aria-disabled={meta.page <= 1} tabIndex={meta.page <= 1 ? -1 : undefined}>←</Link>
            <div>
              <NewsDatePicker key={selectedDate} date={selectedDate} dates={availableDates} category={category} />
            </div>
            <Link prefetch={false} href={makeHref(Math.min(meta.page + 1, meta.totalPages))} aria-label="查看较早一天" aria-disabled={meta.page >= meta.totalPages} tabIndex={meta.page >= meta.totalPages ? -1 : undefined}>→</Link>
          </nav>
        ) : <span />}
        <NewsCategoryMenu className="news-category-menu">
          <summary>
            <span>{category ? categoryLabels[category] : "全部新闻"}</span>
            <i aria-hidden="true">⌄</i>
          </summary>
          <nav aria-label="新闻方向">
            <Link prefetch={false} href={categoryHref()} aria-current={!category ? "page" : undefined}>
              <span>全部新闻</span>
            </Link>
            {coreCategories.map((key) => (
              <Link
                prefetch={false}
                key={key}
                href={categoryHref(key)}
                aria-current={category === key ? "page" : undefined}
              >
                <span>{categoryLabels[key]}</span>
              </Link>
            ))}
          </nav>
        </NewsCategoryMenu>
      </section>

      {failed ? (
        <section className="news-state">
          <h2>新闻暂时无法载入</h2>
          <p>请稍后刷新，继续阅读最新消息。</p>
        </section>
      ) : !newest ? (
        <section className="news-state">
          <h2>{date ? "该日期暂无日报" : "下一版简报正在路上"}</h2>
          {date ? <p>请选择日历中已发布的日期，或<Link prefetch={false} href={newsListingHref({ page: 1, category })}>阅读最新一期</Link>。</p> : <p>自动发布完成后，这里会直接读取最新一期。</p>}
        </section>
      ) : (
        <>
          <NewsFocus listing={listingHref} stories={availableSections.flatMap(key =>
            newest.topics[key].map(({ title, slug, summary }) => ({ title, slug, summary }))
          )} />
          <div className="edition-layout">
            {!category && availableSections.length > 1 && (
              <nav className="edition-jumps" aria-label="直达本期栏目">
                <strong>本期栏目</strong>
                {availableSections.map(key => <a key={key} href={"#" + key}>
                  {categoryLabels[key] || key}<span>{newest.topics[key].length}</span>
                </a>)}
              </nav>
            )}
            <div className="edition">
              {availableSections.map((key, index) => (
                <TopicDesk
                  key={key}
                  category={key}
                  listingHref={listingHref}
                  items={newest.topics[key]}
                  first={index === 0}
                />
              ))}
              {category && !availableSections.length && <p className="news-state">
                本期暂无{categoryLabels[category]}。<Link prefetch={false} href={newsListingHref({ page: 1, date: newest.date })}>查看本期其他栏目</Link>
              </p>}
              {!category && !availableSections.length && <p className="news-state">本期暂无新闻，请选择其他日期。</p>}
            </div>
          </div>

          <nav className="news-pagination" aria-label="新闻按日分页">
            <Link
              prefetch={false}
              href={makeHref(Math.max(meta.page - 1, 1))}
              aria-disabled={meta.page <= 1}
              className={meta.page <= 1 ? "is-disabled" : undefined}
              tabIndex={meta.page <= 1 ? -1 : undefined}
            >
              较新一天
            </Link>
            <div>
              {paginationPages.map((pageNumber) => (
                <Link
                  prefetch={false}
                  key={pageNumber}
                  href={makeHref(pageNumber)}
                  aria-current={pageNumber === meta.page ? "page" : undefined}
                >
                  {pageNumber}
                </Link>
              ))}
            </div>
            <Link
              prefetch={false}
              href={makeHref(Math.min(meta.page + 1, meta.totalPages))}
              aria-disabled={meta.page >= meta.totalPages}
              className={
                meta.page >= meta.totalPages ? "is-disabled" : undefined
              }
              tabIndex={meta.page >= meta.totalPages ? -1 : undefined}
            >
              较早一天
            </Link>
          </nav>
        </>
      )}
    </main>
  );
}
