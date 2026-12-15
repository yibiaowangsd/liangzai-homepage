import { test } from "node:test";
import assert from "node:assert/strict";
import { blank, serialize, parseNotes, asMarkdown, mergeNotes, limits } from "../app/notebook/model.ts";

const item = { ...blank, id: "a01", updated: "2026-12-15T09:00:00.000Z", title: "ML-KEM 互操作", href: "/news/a01?date=2026-12-15" };

test("Backups round-trip notes, skip duplicates and preserve local changes", () => {
  const edited = { ...item, status: "已验证", next: "验证不同版本" };
  const idea = { ...item, id: "a02", status: "灵感", href: "" };
  const notes = parseNotes(serialize([item, idea]));
  assert.deepEqual(notes, [item, idea]);
  assert.deepEqual(mergeNotes([edited], notes), [edited, idea]);
  for (const href of ["/research/tlcp-benchmark", "/knowledge#protocols", "/topics/ml-kem"]) {
    assert.equal(parseNotes(serialize([{ ...item, href }]))[0].href, href);
  }
});

test("Restore rejects invalid, duplicate, unsafe or oversized entries as a unit", () => {
  for (const href of ["javascript:alert(1)", "//elsewhere.test", "/news/../admin", "/news/\\site", "/news/%2e%2e/admin"]) {
    assert.throws(() => parseNotes(serialize([{ ...item, href }])));
  }
  for (const data of [{ id: "#bad" }, { updated: "invalid" }, { title: " " }, { status: "未知" },
    { next: "a".repeat(limits.next + 1) }, { title: 1 }]) {
    assert.throws(() => parseNotes(serialize([{ ...item, ...data }])));
  }
  assert.throws(() => parseNotes(serialize([item, item])));
  assert.throws(() => parseNotes('{"notes":[]}'));
});

test("Markdown preserves internal references and escapes embedded HTML and images", () => {
  const md = asMarkdown([{ ...item, evidence: "![image](https://elsewhere.test/x)", next: "<img src=x>" }]);
  assert.ok(md.includes("https://wangyibiao.com/news/a01?date=2026-12-15"));
  assert.ok(!md.includes("<img") && !md.includes("![image]"));
});
