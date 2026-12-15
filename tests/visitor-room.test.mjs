import test from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { Miniflare } from "miniflare";
import { copy } from "../public/assets/visitor-copy.js";
import { locales } from "../app/i18n/locales.ts";
import { connectVisitors } from "../worker/visitor-room.ts";

const origin = "https://site.test";
const url = origin + "/api/visitors";

test("chat prompts cover every site language", () => {
  for (const locale of Object.keys(locales)) {
    for (const key of Object.keys(copy["zh-CN"])) assert.ok(copy[locale][key]?.trim(), locale + "/" + key);
  }
});

test("visitor connections require a same-origin upgrade and observe the edge limit", async () => {
  const request = (headers = {}) => new Request(url, { headers });
  const headers = { Origin: origin, Upgrade: "websocket" };
  assert.equal((await connectVisitors(request(), {})).status, 426);
  assert.equal((await connectVisitors(request({ Upgrade: "websocket" }), {})).status, 403);
  assert.equal((await connectVisitors(request({ ...headers, Origin: "https://other.test" }), {})).status, 403);
  assert.equal((await connectVisitors(request(headers), {})).status, 503);
  assert.equal((await connectVisitors(request(headers), {
    VISITOR_ROOM: {}, VISITOR_CONNECT_LIMIT: { limit: async () => ({ success: false }) },
  })).status, 429);
});

test("live room deduplicates tabs, broadcasts plain text and waves, and forgets departed guests", { timeout: 18000 }, async t => {
  const bundle = await build({ stdin: { contents: `
    import { connectVisitors } from "./worker/visitor-room.ts";
    export { VisitorRoom } from "./worker/visitor-room.ts";
    export default { fetch: connectVisitors };
  `, resolveDir: process.cwd() }, bundle: true, write: false, format: "esm" });
  const mf = new Miniflare({
    modules: true, script: bundle.outputFiles[0].text, compatibilityDate: "2026-05-15",
    durableObjects: { VISITOR_ROOM: { className: "VisitorRoom", useSQLite: true } },
    outboundService: () => { throw new Error("No external calls"); },
  });
  const sockets = [];
  t.after(async () => {
    for (const ws of sockets) if (ws.readyState === 1) ws.close();
    await mf.dispose();
  });
  async function join(token) {
    const response = await mf.dispatchFetch(url, { headers: { Origin: origin, Upgrade: "websocket" } });
    assert.equal(response.status, 101);
    const ws = response.webSocket;
    sockets.push(ws);
    const queue = [], readers = [];
    ws.addEventListener("message", ({ data }) => {
      const event = data === "pong" ? data : JSON.parse(data);
      if (readers.length) readers.shift()(event);
      else queue.push(event);
    });
    const next = () => queue.length ? Promise.resolve(queue.shift()) : new Promise(resolve => readers.push(resolve));
    ws.accept();
    ws.send(JSON.stringify({ type: "join", token }));
    const welcome = await next();
    assert.equal(welcome.type, "welcome");
    assert.ok(!JSON.stringify(welcome).includes(token));
    return { ws, next, alias: welcome.alias, say: (text, id = crypto.randomUUID()) =>
      ws.send(JSON.stringify({ type: "say", text, id, alias: "admin" })) };
  }
  async function count(n, ...peers) {
    for (const peer of peers) assert.deepEqual(await peer.next(), { type: "presence", count: n });
  }
  const token = crypto.randomUUID();
  const a = await join(token);
  await count(1, a);
  const b = await join(crypto.randomUUID());
  await count(2, a, b);
  const tab = await join(token);
  assert.equal(tab.alias, a.alias);
  assert.notEqual(b.alias, a.alias);
  await count(2, a, b, tab);
  const id = crypto.randomUUID();
  a.say("  大家好 <b>ML-KEM</b>  ", id);
  const delivered = await b.next();
  assert.deepEqual(delivered, { type: "message", alias: a.alias, text: "大家好 <b>ML-KEM</b>", time: delivered.time });
  assert.deepEqual(await a.next(), { ...delivered, id });
  assert.deepEqual(await tab.next(), delivered);
  tab.say("too soon");
  assert.equal((await tab.next()).type, "slow");
  b.say("x".repeat(281));
  assert.equal((await b.next()).type, "invalid");
  b.say("👋");
  for (const peer of [a, b, tab]) assert.equal((await peer.next()).text, "👋");
  a.ws.send("ping");
  assert.equal(await a.next(), "pong");
  tab.ws.close();
  await count(2, a, b);
  b.ws.close();
  await count(1, a);
  const c = await join(crypto.randomUUID());
  await count(2, a, c);
  c.ws.send("ping");
  assert.equal(await c.next(), "pong", "late arrivals must not get chat history");
});
