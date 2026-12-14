// Technical names recur as “ML‑KEM”, “MLKEM” and “ML KEM” across sources.
// Keep '+' and dots significant for algorithm names and version numbers.
export function compactTerm(value: string) {
  return value.normalize("NFKC").toLowerCase().replace(/[\s_‐‑‒–—-]+/gu, "");
}

export function queryTerms(value: string) {
  return [...new Set(value.trim().split(/\s+/u).map(compactTerm).filter(Boolean))];
}
