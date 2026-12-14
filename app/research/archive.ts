import type { ResearchEntry } from "./types";
import { compactTerm, queryTerms } from "./query.ts";

export type Search = { q?: string | string[]; tag?: string | string[] };

const fullText = new WeakMap<ResearchEntry, string>();
function searchable(entry: ResearchEntry) {
  const cached = fullText.get(entry);
  if (cached) return cached;
  const fields = [
    entry.title, entry.date, entry.subtitle, entry.question, entry.status, ...entry.tags,
    ...entry.summary, entry.scope, ...entry.process.flatMap(step => [step.title, step.detail]),
    ...entry.sections.flatMap(section => [
      section.title, ...(section.paragraphs ?? []), ...(section.bullets ?? []),
      ...(section.table?.headers ?? []), ...(section.table?.rows.flat() ?? []), section.code,
    ]),
    ...entry.sources.flatMap(source => [source.title, source.version, source.note]),
    ...entry.revisions.map(revision => revision.detail),
  ];
  const text = compactTerm(fields.join("\n|\n"));
  fullText.set(entry, text);
  return text;
}

export function archiveView(entries: ResearchEntry[], params: Search) {
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const selected = params.tag;
  const tag = typeof selected === "string" && entries.some(entry => entry.tags.includes(selected)) ? selected : "";
  const terms = queryTerms(q);
  const results = entries.filter(entry =>
    (!tag || entry.tags.includes(tag)) && terms.every(term => searchable(entry).includes(term))
  );
  const query = new URLSearchParams();
  if (q) query.set("q", q);
  if (tag) query.set("tag", tag);
  const suffix = query.size ? "?" + query.toString() : "";
  return { q, tag, results, suffix };
}

export function tagHref(tag: string) {
  return "/research?" + new URLSearchParams({ tag }) + "#research-archive";
}
