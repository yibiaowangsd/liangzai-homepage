import test from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";

// Bundle only the route and its registered JSON sources. No server or network needed.
const compiled = await build({
  entryPoints: ["app/research/lookup/route.ts"], write: false,
  bundle: true, format: "esm", platform: "node",
});
const { POST } = await import("data:text/javascript;base64," + Buffer.from(compiled.outputFiles[0].contents).toString("base64"));
const lookup = body => POST(new Request("https://example.test/research/lookup", { method: "POST", body }));

test("research lookup matches normalized headings, then body text, with no private data", async () => {
  const response = await lookup("ＭＬ‑ＤＳＡ 换钥");
  assert.equal(response.headers.get("cache-control"), "no-store");
  const { results } = await response.json();
  assert.equal(results[0].slug, "mldsa-external-mu-key-binding");
  assert.equal(results[0].direct, true);
  const body = await (await lookup("AWS-LC Pretzel")).json();
  assert.ok(body.results.some(hit => hit.title.includes("Pretzel") && !hit.direct));
  for (const item of [...results, ...body.results]) {
    assert.deepEqual(Object.keys(item).sort(), ["date", "direct", "slug", "subtitle", "title"]);
  }
});

test("research lookup limits previews, query size and empty terms", async () => {
  const payload = await (await lookup("TLS")).json();
  assert.ok(payload.total > 3);
  assert.equal(payload.results.length, 3);
  assert.deepEqual(await (await lookup(" -- ")).json(), { total: 0, results: [] });
  assert.equal((await lookup("q".repeat(513))).status, 413);
  assert.equal((await lookup(new URLSearchParams({ q: "TLS" }))).status, 415);
});
