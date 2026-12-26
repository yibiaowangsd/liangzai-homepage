import policy from "../../news/edition-policy.json";

export type NewsItem = {
  id: number;
  slug: string;
  title: string;
  summary: string | null;
  content?: string;
  category: string;
  tags: string | null;
  source_name: string | null;
  source_url: string | null;
  cover_image: string | null;
  published_at: string;
  created_at?: string;
  updated_at?: string;
  status?: string;
};

export type NewsEdition = {
  date: string;
  total: number;
  topics: Record<string, NewsItem[]>;
  schema_version?: number;
  coverage?: Record<string, { count: number; note: string }>;
};

export type EditionsPayload = {
  data: NewsEdition[];
  meta: {
    page: number;
    pageSize: number;
    totalDays: number;
    totalPages: number;
    dates?: string[];
  };
};

export const NEWS_API = "https://api.wangyibiao.com";

export const coreCategories = Object.keys(policy.categories) as (keyof typeof policy.categories)[];
export const categoryLabels: Record<string, string> = {
  ...Object.fromEntries(Object.entries(policy.categories).map(([key, value]) => [key, value.label])),
  industry: "产业动态", daily: "每日前沿",
};
export const categoryEnglish: Record<string, string> = Object.fromEntries(Object.entries(policy.categories).map(([key, value]) => [key, value.english]));
export const categoryCovers: Record<string, string> = {
  ...Object.fromEntries(Object.entries(policy.categories).map(([key, value]) => [key, value.cover])),
  industry: "/news-covers/ai.svg", daily: "/news-covers/pqc.svg",
};

export { coverFor } from "./keyword-cover";

export function parseTags(tags: string | null): string[] {
  if (!tags) return [];
  try {
    const value = JSON.parse(tags);
    return Array.isArray(value) ? value.map(String).filter(Boolean) : [];
  } catch {
    return tags.split(",").map((tag) => tag.trim()).filter(Boolean);
  }
}

// Immutable formatters can be reused without retaining any request data.
let newsTime: Intl.DateTimeFormat | undefined;
const editionFormat: Intl.DateTimeFormatOptions = {
  timeZone: "Asia/Shanghai", year: "numeric", month: "long", day: "numeric", weekday: "short",
};
let editionDay: Intl.DateTimeFormat | undefined;

export function formatNewsDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  newsTime ??= new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
  });
  return newsTime.format(date);
}

export function formatEditionDate(value: string, locale = "zh-CN"): string {
  const date = new Date(value + "T00:00:00+08:00");
  if (Number.isNaN(date.getTime())) return value;
  if (locale !== "zh-CN") return new Intl.DateTimeFormat(locale, editionFormat).format(date);
  editionDay ??= new Intl.DateTimeFormat("zh-CN", editionFormat);
  return editionDay.format(date);
}

export async function getNewsEditions(
  page = 1,
  pageSize = 1,
  category?: string,
  date?: string,
): Promise<EditionsPayload> {
  const url = new URL("/api/news/editions", NEWS_API);
  url.searchParams.set("page", String(page));
  // Retain the old pageSize argument while enforcing one complete edition per page.
  url.searchParams.set("pageSize", String(Math.min(Math.max(pageSize || 1, 1), 1)));
  if (category) url.searchParams.set("category", category);
  if (date) url.searchParams.set("date", date);

  const response = await fetch(url, {
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error("News API returned " + response.status);
  }
  return (await response.json()) as EditionsPayload;
}

export async function getFeaturedNews(limit = 6, signal?: AbortSignal): Promise<{
  edition_date: string | null;
  data: NewsItem[];
}> {
  const url = new URL("/api/news/featured", NEWS_API);
  url.searchParams.set("limit", String(limit));
  const response = await fetch(url, {
    cache: "no-store",
    headers: { Accept: "application/json" },
    signal,
  });
  if (!response.ok) {
    throw new Error(`News API returned ${response.status}`);
  }
  return (await response.json()) as { edition_date: string | null; data: NewsItem[] };
}

export async function getNewsDetail(slug: string): Promise<NewsItem | null> {
  const response = await fetch(
    NEWS_API + "/api/news/" + encodeURIComponent(slug),
    {
      cache: "no-store",
      headers: { Accept: "application/json" },
    },
  );

  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`News API returned ${response.status}`);
  }
  return (await response.json()) as NewsItem;
}
