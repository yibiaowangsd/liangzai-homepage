import { projectGroups } from "../app/experience/project-groups.ts";
import assert from "node:assert/strict";
import test from "node:test";
import {
  destinations,
  searchDestinations,
} from "../app/experience/destinations.ts";

test("jump search resolves Chinese and algorithm queries without inventing destinations", () => {
  assert.equal(searchDestinations("模型 奶龙")[0].href, "/models");
  assert.equal(searchDestinations("ML-KEM")[0].href, "/pqc-arsenal");
  assert.equal(searchDestinations("签名 wasm")[0].href, "/pqc-practice");
  assert.equal(searchDestinations("  NEWS  ")[0].href, "/news");
  assert.deepEqual(searchDestinations("不存在的目的地"), []);
  assert.equal(searchDestinations("").length, destinations.length);
  assert.equal(searchDestinations("动态跟踪")[0].href, "/tracking");
  assert.equal(searchDestinations("追踪")[0].href, "/topics");
  assert.deepEqual(searchDestinations("互通"), []);
  assert.equal(searchDestinations("生活")[0].href, "/wo");
  assert.deepEqual(searchDestinations("观测站"), []);
  assert.equal(
    new Set(destinations.map((item) => item.href)).size,
    destinations.length,
  );
});

test("retired observatory links return to the homepage", async () => {
  const { default: worker } = await import("../dist/server/index.js");
  const response = await worker.fetch(
    new Request("http://localhost/observatory?form=wave"),
    {
      ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) },
    },
    { waitUntil() {}, passThroughOnException() {} },
  );
  assert.equal(response.status, 307);
  assert.equal(response.headers.get("location"), "http://localhost/");
});

test("the project shelves cover every destination except the personal links exactly once", () => {
  const paths = projectGroups.flatMap(group => group.paths);
  assert.deepEqual(paths.sort(), destinations.map(item => item.href).filter(href => !["/", "/about"].includes(href)).sort());
  assert.equal(searchDestinations("ＭＬ‑ＫＥＭ")[0].href, "/pqc-arsenal");
  assert.equal(searchDestinations("ml_dsa wasm")[0].href, "/pqc-practice");
  assert.deepEqual(searchDestinations("—"), []);
});
