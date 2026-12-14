import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { archiveView, tagHref } from "../app/research/archive.ts";
import { compactTerm, queryTerms } from "../app/research/query.ts";
import { changeReadState } from "../app/topics/tracking.ts";
import { unreadEvents } from "../news/topics.js";

test("technical search normalizes fullwidth characters and common separators without losing + signs", () => {
  assert.equal(compactTerm("ＭＬ‑ＫＥＭ 768"), "mlkem768");
  assert.equal(compactTerm("RFC 9954"), "rfc9954");
  assert.equal(compactTerm("AIGIS_Enc+"), "aigisenc+");
  assert.deepEqual(queryTerms(" TLS  ML-KEM mlkem "), ["tls", "mlkem"]);
});

test("research search covers body text, respects tags, and round-trips only supported query fields", () => {
  const entries = ["2026-12-14-smtp-starttls-hybrid-offer", "2026-11-08-tls-hybrid-binding"]
    .map(file => JSON.parse(readFileSync(new URL("../research/" + file + ".json", import.meta.url))));
  const tag = "SMTP STARTTLS";
  const view = archiveView(entries, { q: " RFC9846 x25519mlkem768 ", tag, returnTo: "https://example.invalid" });
  assert.deepEqual(view.results, [entries[0]]);
  assert.equal(view.suffix, "?q=RFC9846+x25519mlkem768&tag=SMTP+STARTTLS");
  assert.deepEqual(archiveView(entries, { q: ["one", "two"], tag: "unknown" }).results, entries);
  assert.equal(archiveView(entries, { q: "unmatched_123456" }).results.length, 0);
  assert.equal(tagHref("AIGIS+"), "/research?tag=AIGIS%2B#research-archive");
});

test("marking only filtered events preserves other entries, following, and revision semantics", () => {
  const initial = { followed: true, seen: { old: "v1" } };
  const current = { id: "new", version: "v1" };
  const changed = changeReadState(initial, [current], true);
  assert.deepEqual(changed, { followed: true, seen: { old: "v1", new: "v1" } });
  assert.deepEqual(initial.seen, { old: "v1" });
  assert.equal(unreadEvents([current], changed.seen).length, 0);
  assert.equal(unreadEvents([{ ...current, version: "v2" }], changed.seen).length, 1);
  assert.deepEqual(changeReadState(changed, [current], false), initial);
});
