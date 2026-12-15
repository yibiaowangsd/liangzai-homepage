import assert from "node:assert/strict";
import { test } from "node:test";
import { interests, matchFocus, rankFocus, readFocus } from "../app/news/focus.ts";

const story = (title, summary = null) => ({ title, summary, slug: title });
const settings = { directions: interests.map(item => item.id), keyword: "" };
const rows = [
  story("无关快讯"),
  story("产品升级", "增加 SSH 互通测试"),
  story("TLCP 单向认证开销"),
  story("证书链更新", "采用 ML‑DSA 参数集"),
];

test("empty or corrupt local preferences preserve editorial order", () => {
  for (const value of [null, "{", "null", "true", '{"directions":"tls","keyword":42}']) {
    const parsed = readFocus(value);
    assert.deepEqual(parsed, { directions: [], keyword: "" });
    const ranked = rankFocus(rows, parsed);
    assert.ok(ranked.every(entry => !entry.match));
    assert.deepEqual(ranked.map(entry => entry.item), rows);
  }
  assert.deepEqual(readFocus('{"directions":["tls","tls","bogus"],"keyword":" PQMagic "}'),
    { directions: ["tls"], keyword: "PQMagic" });
});

test("title outranks summary, one reason per story, and source order stays intact", () => {
  const ranked = rankFocus(rows, settings);
  assert.deepEqual(ranked.map(entry => entry.item), [rows[2], rows[3], rows[1], rows[0]]);
  assert.equal(ranked[1].match?.term, "证书");
  assert.equal(ranked[1].match?.href, "/knowledge#certificates");
  assert.equal(ranked[2].match?.source, "summary");
  assert.equal(ranked[2].match?.term, "SSH");
  assert.equal(ranked[3].match, null);
  assert.equal(rows[0].title, "无关快讯");
});

test("engineering questions correspond to selected interests and variants", () => {
  for (const [id, terms, anchor] of [
    ["tls", ["TLCP", "DTLS1.3", "STARTTLS", "tongsuo", "铜锁"], "protocols"],
    ["exchange", ["OpenSSH", "IKEv2", "IPsec"], "protocols"],
    ["pqc", ["ML‑DSA", "mlkem", "AIGIS+", "PQMagic", "liboqs"], "algorithms"],
    ["pki", ["X.509", "WebPKI", "证书"], "certificates"],
    ["migration", ["抗量子迁移", "RFC10073", "IETF"], "migration"],
    ["qkd", ["量子密钥分发", "QKD"], "/research/qkd-key-pool-budget-and-outage"],
  ]) {
    for (const term of terms) {
      const chosen = { directions: [id], keyword: "" };
      const match = matchFocus(story(term + "技术进展"), chosen);
      assert.equal(match?.href, anchor.startsWith("/") ? anchor : "/knowledge#" + anchor);
      assert.ok(match?.question.endsWith("？"));
      assert.equal(matchFocus(story("likely quick update"), chosen), null);
    }
  }
});

test("custom keyword matching is local, case insensitive and literal", () => {
  const custom = { directions: [], keyword: "PQMagic" };
  assert.equal(matchFocus(story("测试", "pqmagic"), custom)?.term, "PQMagic");
  assert.equal(matchFocus(story("ML-DSA"), custom), null);
  assert.equal(matchFocus(story("任意新闻"), { ...custom, keyword: ".*" }), null);
});
