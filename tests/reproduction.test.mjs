import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { reproductionFor, researchBrief } from "../app/research/reproduction.ts";

const entries = readdirSync("research").filter(name => name.endsWith(".json"))
  .map(name => JSON.parse(readFileSync("research/" + name, "utf8")));
const directory = "https://github.com/yibiaowangsd/liangzai-homepage/tree/main/";
const file = directory.replace("/tree/", "/blob/");

test("article guides link to tracked experiment material or the original unexecuted plan", () => {
  const plans = [];
  const directories = new Set();
  for (const entry of entries.filter(item => item.date <= "2026-12-15")) {
    const guide = reproductionFor(entry);
    assert.ok(guide.links.length, entry.slug);
    for (const link of guide.links) {
      if (link.href.startsWith("#")) {
        assert.ok(entry.sections.some(section => "#" + section.id === link.href), entry.slug);
      } else if (link.href.startsWith(directory)) {
        const path = link.href.slice(directory.length);
        assert.equal(path, "research/experiments/" + entry.date);
        assert.ok(statSync(path).isDirectory());
        directories.add(entry.date);
      } else {
        assert.ok(link.href.startsWith(file), link.href);
        assert.ok(statSync(link.href.slice(file.length)).isFile());
      }
    }
    if (guide.links.every(link => link.href.startsWith("#"))) {
      plans.push(entry.slug);
      assert.equal(guide.command, undefined);
      assert.match(guide.instruction, /暂无公开复测脚本/);
    } else {
      assert.ok(guide.command || guide.links.some(link => link.href.endsWith("/README.md")), entry.slug);
    }
    for (const source of entry.sources.filter(s => s.url.startsWith(directory) || s.url.startsWith(file))) {
      assert.ok(guide.links.some(link => link.href === source.url), entry.slug);
    }
  }
  assert.deepEqual(plans.sort(), ["external-psk-qkd-tls-lifecycle", "ikev2-hybrid-key-epochs-and-fragmentation", "tls-hybrid-binding-and-downgrade"]);
  assert.deepEqual([...directories].sort(), readdirSync("research/experiments", { withFileTypes: true })
    .filter(item => item.isDirectory() && item.name <= "2026-12-15").map(item => item.name).sort());
});

test("Markdown exports include source attribution, scope, audit links and versioned feedback drafts", () => {
  for (const entry of entries) {
    const text = researchBrief(entry);
    const guide = reproductionFor(entry);
    for (const value of [entry.title, entry.updated, entry.scope, entry.status, ...entry.summary, ...entry.sources.map(s => s.url)]) {
      assert.ok(text.includes(value), entry.slug);
    }
    const url = new URL(guide.feedback);
    assert.equal(url.pathname, "/yibiaowangsd/liangzai-homepage/issues/new");
    assert.equal(url.searchParams.get("template"), "reproduction.md");
    assert.ok(url.searchParams.get("title").includes(entry.slug));
    assert.ok(url.searchParams.get("title").includes(entry.updated));
    assert.ok(text.includes("https://wangyibiao.com/research/" + entry.slug));
    assert.equal(text.includes("/research/smtp-acceptance"), entry.slug === "smtp-starttls-hybrid-offer");
    for (const link of guide.links) {
      assert.ok(text.includes(new URL(link.href, "https://wangyibiao.com/research/" + entry.slug).href));
    }
  }
  assert.match(readFileSync(".github/ISSUE_TEMPLATE/reproduction.md", "utf8"), /公开讨论/);
});

test("new articles automatically expose source links without claiming an experiment", () => {
  const url = directory + "research/experiments/fixture";
  const guide = reproductionFor({ slug: "unregistered", sections: [], sources: [{ url, title: "样例" }] });
  assert.deepEqual(guide.links, [{ href: url, label: "样例" }]);
  assert.equal(guide.title, "资料复核与反馈");
  assert.equal(guide.command, undefined);
});
