// Run from the repository root after a production build. This process never
// forwards fetch: both page rendering and API cache reads use local fixtures.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { performance } from "node:perf_hooks";

const root = resolve(process.argv[2] || ".");
const load = path => import(pathToFileURL(resolve(root, path)).href);
const fixture = JSON.parse(readFileSync("news/inbox/2026-12-20.json", "utf8"));
const stories = new Map();
const topics = {};
for (const [id, item] of fixture.items.entries()) {
  const { slug, title, summary, category, tags, published_at, source_url, source_name, cover_image } = item;
  const preview = { id, slug, title, summary, category, tags: JSON.stringify(tags), published_at, source_url, source_name, cover_image };
  (topics[category] ??= []).push(preview);
  stories.set(slug, JSON.stringify({ ...preview, content: item.content }, null, 2));
}
const edition = JSON.stringify({
  data: [{ date: fixture.date, total: stories.size, topics, coverage: fixture.coverage }],
  meta: { page: 4, pageSize: 1, totalDays: 90, totalPages: 90,
    dates: Array.from({ length: 90 }, (_, i) => new Date(Date.UTC(2026, 11, 23 - i)).toISOString().slice(0, 10)) },
}, null, 2);
let calls = 0;
globalThis.fetch = async input => {
  calls++;
  const url = new URL(input instanceof Request ? input.url : input);
  assert.equal(url.origin, "https://api.wangyibiao.com");
  const body = url.pathname === "/api/news/editions" ? edition : stories.get(url.pathname.slice("/api/news/".length));
  assert.ok(body, url.pathname);
  return new Response(body, { headers: { "Content-Type": "application/json" } });
};
const { default: site } = await load("dist/server/index.js");
const { default: api } = await load("news-worker/index.js");
const ctx = { waitUntil() {}, passThroughOnException() {} };
const env = { ASSETS: { fetch() { throw new Error("Unexpected asset"); } } };
const clock = process.threadCpuUsage ?? process.cpuUsage;
const rounds = Number(process.env.ROUNDS ?? 160);
assert.ok(Number.isSafeInteger(rounds) && rounds > 0);
console.log({ node: process.version, clock: clock.name, rounds, articles: stories.size });
const output = [];
async function measure(name, run) {
  const samples = [];
  let bytes = 0, startCpu;
  for (let i = -30; i < rounds; i++) {
    if (i === 0) { calls = 0; startCpu = clock(); }
    const start = performance.now();
    const response = await run(Math.abs(i));
    const body = await response.arrayBuffer();
    const elapsed = performance.now() - start;
    assert.equal(response.status, 200);
    assert.ok(body.byteLength > 500);
    if (i >= 0) {
      samples.push(elapsed);
      bytes += body.byteLength;
    }
  }
  const total = clock(startCpu);
  function quantile(q) {
    const sorted = samples.slice().sort((a, b) => a - b);
    return Number(sorted[Math.ceil(q * rounds) - 1].toFixed(3));
  }
  output.push({ name, cpuMeanMs: Number(((total.user + total.system) / rounds / 1000).toFixed(3)),
    wallP50ms: quantile(.5), wallP95ms: quantile(.95), apiCalls: calls / rounds, bytes: Math.round(bytes / rounds) });
}
for (const crawler of [true, false]) {
  for (const listing of [false, true]) {
    await measure((crawler ? "crawler" : "browser") + (listing ? " list" : " detail"), i => {
      const path = listing ? "/news" : "/news/" + fixture.items[i % stories.size].slug;
      const request = new Request("https://wangyibiao.com" + path + "?date=" + fixture.date, { headers: { accept: "text/html" } });
      if (crawler) Object.defineProperty(request, "cf", { value: { verifiedBotCategory: "AI Crawler" } });
      return site.fetch(request, env, ctx);
    });
  }
}
globalThis.caches = { default: { async match() {
  return new Response(edition, { headers: { "Content-Type": "application/json; charset=utf-8" } });
} } };
await measure("API editions HIT", async () => {
  const response = await api.fetch(new Request("https://api.wangyibiao.com/api/news/editions"), {});
  assert.equal(response.headers.get("X-News-Cache"), "HIT");
  assert.equal(response.headers.get("X-News-Rows-Read"), "0");
  return response;
});
console.table(output);
