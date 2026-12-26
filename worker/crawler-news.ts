import { categoryLabels, coreCategories, getNewsDetail, getNewsEditions } from "../app/news/news-api";
import { newsListingHref, newsStoryHref, parseNewsContext } from "../app/news/navigation";
import { newsEditionDate } from "../public/assets/news-search.js";

// Only Cloudflare's verified category selects this representation. Never trust
// User-Agent or a client-provided header. Leave all app protocol requests alone.
type EdgeRequest = Request & { cf?: { verifiedBotCategory?: string } };

export function isCrawlerNews(request: EdgeRequest, url: URL): boolean {
  if (request.method !== "GET" || request.cf?.verifiedBotCategory !== "AI Crawler") return false;
  if (url.pathname !== "/news" &&
      (url.pathname.length > 166 || !/^\/news\/\d{8}-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(url.pathname))) return false;
  const headers = request.headers;
  return !headers.has("Cookie") && !headers.has("Authorization") &&
    !headers.has("RSC") && !headers.has("Next-Action") && !headers.has("Next-Router-State-Tree") &&
    !url.searchParams.has("_rsc") && (headers.get("Accept") ?? "").includes("text/html");
}

function escape(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function link(href: string, text: string) {
  return '<a href="' + escape(href) + '">' + escape(text) + '</a>';
}

function html(title: string, body: string, status = 200) {
  return new Response('<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>' +
    escape(title) + '</title></head><body><main><h1>' + escape(title) + '</h1>' + body +
    '</main></body></html>', {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "Content-Security-Policy": "default-src 'none'; base-uri 'none'; frame-ancestors 'none'",
      "X-News-Render": "crawler",
      ...(status === 503 ? { "Retry-After": "60" } : {}),
    },
  });
}

async function article(slug: string) {
  const item = await getNewsDetail(slug);
  if (!item?.content) return html("新闻未找到", link("/news", "前沿新闻"), 404);
  const date = newsEditionDate(item.published_at);
  const source = item.source_url && /^https?:\/\//i.test(item.source_url)
    ? link(item.source_url, item.source_name || "原始来源") : escape(item.source_name || "");
  return html(item.title, '<article><p>' + escape(date) + ' · ' + source + '</p><p>' +
    escape(item.summary ?? "") + '</p><pre>' + escape(item.content) + '</pre></article>' +
    link(newsListingHref({ page: 1, date }), "返回本期"));
}

async function listing(params: URLSearchParams) {
  const one = (name: string) => {
    const values = params.getAll(name);
    return values.length === 1 ? values[0] : undefined;
  };
  const { page, category, date } = parseNewsContext({ page: one("page"), category: one("category"), date: one("date") });
  const { data, meta } = await getNewsEditions(page, 1, category, date);
  const edition = data[0];
  if (!edition) return html("前沿新闻", (date ? "该日期暂无日报" : "下一版简报正在路上") + link("/news", "最新一期"));
  const sections = category ? [category] : Array.from(new Set([...coreCategories, ...Object.keys(edition.topics)]));
  const body = ["<time>" + escape(edition.date) + "</time>"];
  for (const key of sections) {
    const items = edition.topics[key];
    if (!items?.length) continue;
    body.push("<h2>" + escape(categoryLabels[key] || key) + "</h2>");
    for (const item of items) {
      // Link to each story once, without spawning page/category/date permutations.
      body.push("<article><h3>" + link(newsStoryHref(item.slug, "/news"), item.title) +
        "</h3><p>" + escape(item.summary ?? "") + "</p><small>" + escape(item.source_name ?? "") + "</small></article>");
    }
  }
  if (body.length === 1) body.push("<p>本期暂无新闻。</p>");
  if (meta.page > 1) body.push(link(newsListingHref({ page: meta.page - 1, category }), "较新一天"));
  if (meta.page < meta.totalPages) body.push(link(newsListingHref({ page: meta.page + 1, category }), "较早一天"));
  return html("前沿新闻", body.join("\n"));
}

// Use the same public, published-only API as the interactive pages. Do not
// expose internal edition coverage, forward credentials or cache across clients.
export async function crawlerNews(url: URL): Promise<Response> {
  try {
    return await (url.pathname === "/news" ? listing(url.searchParams) : article(url.pathname.slice(6)));
  } catch {
    return html("新闻暂时无法载入", "请稍后重试。", 503);
  }
}
