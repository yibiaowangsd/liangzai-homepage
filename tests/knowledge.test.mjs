import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fieldFor, fields } from "../app/knowledge/fields.ts";
import worker from "../dist/server/index.js";

const load = file => JSON.parse(readFileSync(file, "utf8"));
const studies = readdirSync("research").filter(file => file.endsWith(".json")).map(file => load("research/" + file));
const fetchPath = path => worker.fetch(new Request("https://example.test" + path),
  { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
  { waitUntil() {}, passThroughOnException() {} });

test("the handbook links all registered studies, standards and real technical routes", async () => {
  const response = await fetchPath("/knowledge");
  assert.equal(response.status, 200);
  const html = await response.text();
  const catalog = Object.assign({}, ...readdirSync("app/tracking/data").filter(file => file.endsWith(".json"))
    .map(file => load("app/tracking/data/" + file)));
  for (const field of fields) {
    assert.ok(html.includes('id="' + field.id + '"'));
    assert.ok(studies.some(item => item.slug === field.lead));
    assert.equal(fieldFor(field.lead), field);
    for (const [, path] of field.references) assert.ok(Object.hasOwn(catalog, path), path);
    for (const [, href] of field.practice) {
      const path = href.split("#")[0];
      if (path.startsWith("/pqc-practice/")) {
        assert.ok(readFileSync("public/pqc-practice/index.html", "utf8").includes('id="replay"'));
        continue;
      }
      const res = await fetchPath(path);
      assert.equal(res.status, 200, href);
      if (href.includes("#")) assert.ok((await res.text()).includes('id="' + href.split("#")[1] + '"'));
    }
  }
  for (const { slug } of studies) assert.ok(html.includes('href="/research/' + slug + '"'), slug);
});

test("the built Worker serves downloadable research briefs and a 32-row acceptance sample", async () => {
  for (const study of studies) {
    const res = await fetchPath("/research/" + study.slug + "/brief");
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-disposition"), /attachment; filename=".+\.md"/);
    assert.ok((await res.text()).includes(study.title));
  }
  assert.equal((await fetchPath("/research/unknown/brief")).status, 404);
  const csv = await fetchPath("/research/smtp-acceptance");
  assert.equal(csv.status, 200);
  assert.match(csv.headers.get("content-disposition"), /attachment; filename=".+\.csv"/);
  assert.equal((await csv.text()).trim().split("\n").length, 33);
});
