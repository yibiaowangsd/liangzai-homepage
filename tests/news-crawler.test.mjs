import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import { Miniflare } from "miniflare";

const slug = "20261220-test-story";
const item = {
  slug, title: "标题 <script>", category: "protocol", summary: "摘要 & 来源",
  published_at: "2026-12-19T17:00:00Z", source_url: "https://example.org/?a=1&b=2",
  source_name: "A & B", content: "正文 </pre><script>bad()</script>\n最后一行",
};
const edition = {
  data: [{ date: "2026-12-20", topics: { protocol: [item] }, coverage: { protocol: { note: "internal-only" } } }],
  meta: { page: 2, totalPages: 3 },
};
const url = "https://wangyibiao.com/news";
const headers = { Accept: "text/html,application/xhtml+xml" };
const cf = { verifiedBotCategory: "AI Crawler" };

test("the built Worker sends verified crawlers public content, never the app shell or internal notes", async t => {
  const requests = [];
  let upstream = 200;
  t.mock.method(globalThis, "fetch", async input => {
    const target = new URL(input instanceof Request ? input.url : input);
    assert.equal(target.origin, "https://api.wangyibiao.com");
    requests.push(target);
    if (upstream !== 200) return new Response("upstream detail", { status: upstream });
    return Response.json(target.pathname === "/api/news/editions" ? edition : item);
  });
  const { default: worker } = await import("../dist/server/index.js");
  function render(path, category) {
    const request = new Request(url + path, { headers: { ...headers, "User-Agent": "ExampleCrawler" } });
    Object.defineProperty(request, "cf", { value: { verifiedBotCategory: category } });
    return worker.fetch(request, {}, { waitUntil() {}, passThroughOnException() {} });
  }
  const story = await render("/" + slug + "?page=2&category=protocol", "AI Crawler");
  assert.equal(story.headers.get("X-News-Render"), "crawler");
  assert.match(story.headers.get("Cache-Control"), /no-store/);
  const body = await story.text();
  assert.match(body, /标题 &lt;script&gt;/);
  assert.match(body, /正文 &lt;\/pre&gt;&lt;script&gt;bad\(\)&lt;\/script&gt;\n最后一行/);
  assert.match(body, /href="https:\/\/example.org\/\?a=1&amp;b=2"/);
  assert.match(body, /href="\/news\?date=2026-12-20"/);
  assert.doesNotMatch(body, /<script|internal-only/);
  assert.deepEqual(requests.map(value => value.pathname), ["/api/news/" + slug]);

  const list = await render("?date=2026-12-20&category=protocol&token=ignore", "AI Crawler");
  assert.equal(requests.length, 2);
  assert.equal(requests[1].search, "?page=1&pageSize=1&category=protocol&date=2026-12-20");
  const listing = await list.text();
  assert.match(listing, /href="\/news\/20261220-test-story"/);
  assert.match(listing, /摘要 &amp; 来源/);
  assert.match(listing, /href="\/news\?page=3&amp;category=protocol"/);
  assert.doesNotMatch(listing, /<script|internal-only|token=|最后一行/);

  const normal = await render("?date=2026-12-20", undefined);
  assert.equal(normal.headers.has("X-News-Render"), false);
  assert.match(await normal.text(), /class="news-date-trigger"/);
  upstream = 404;
  assert.equal((await render("/" + slug, "AI Crawler")).status, 404);
  upstream = 429;
  for (const path of ["", "/" + slug]) {
    const error = await render(path, "AI Crawler");
    assert.equal(error.status, 503);
    assert.equal(error.headers.get("Retry-After"), "60");
    assert.doesNotMatch(await error.text(), /upstream detail/);
  }
});

test("workerd keeps unverified, personalized, non-HTML and reserved routes on their normal path", async t => {
  const bundle = await build({
    stdin: { resolveDir: process.cwd(), contents: `
      import { isCrawlerNews, crawlerNews } from "./worker/crawler-news.ts";
      export default { fetch(req) {
        const url = new URL(req.url);
        return isCrawlerNews(req, url) ? crawlerNews(url) : new Response(null, { status: 204 });
      } };
    ` },
    bundle: true, write: false, format: "esm", platform: "browser",
  });
  const calls = [];
  const mf = new Miniflare({
    modules: true, script: bundle.outputFiles[0].text, compatibilityDate: "2026-05-15", cf: false,
    outboundService(request) {
      calls.push(request.url);
      return Response.json({ ...item, source_url: "javascript:alert(1)" });
    },
  });
  t.after(() => mf.dispose());
  const read = (path, options = {}) => mf.dispatchFetch(url + path, { cf, headers, ...options });
  const ok = await read("/" + slug);
  assert.equal(ok.status, 200);
  assert.doesNotMatch(await ok.text(), /javascript:/);
  for (const path of [".rsc", "?_rsc=abc", "/weekly", "/subscribe", "/admin", "/other", "/" + slug + ".rsc"]) {
    assert.equal((await read(path)).status, 204, path);
  }
  for (const options of [
    { method: "POST" }, { cf: {} }, { cf: { verifiedBotCategory: "AI Assistant" } },
    { headers: { ...headers, Cookie: "liangzai-locale=en" } },
    { headers: { ...headers, Authorization: "Bearer local-test" } },
    { headers: { ...headers, RSC: "1" } }, { headers: { Accept: "application/json" } },
  ]) assert.equal((await read("", options)).status, 204);
  assert.deepEqual(calls, ["https://api.wangyibiao.com/api/news/" + slug]);
});
