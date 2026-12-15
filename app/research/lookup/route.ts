import { researchEntries } from "../entries";
import { archiveView } from "../archive";
import { compactTerm, queryTerms } from "../query";

const headers = { "Cache-Control": "no-store" };

// POST keeps the typed fragment out of URLs. Only return short public metadata.
export async function POST(request: Request) {
  if (request.headers.get("Content-Type")?.split(";")[0] !== "text/plain")
    return new Response(null, { status: 415, headers });
  // A browser may omit Content-Length. Bound the stream before decoding it.
  const bytes = new Uint8Array(512);
  let used = 0;
  const reader = request.body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    if (used + value.length > bytes.length) {
      await reader.cancel();
      return new Response(null, { status: 413, headers });
    }
    bytes.set(value, used);
    used += value.length;
  }
  const q = new TextDecoder().decode(bytes.subarray(0, used)).trim().slice(0, 100);
  const terms = queryTerms(q);
  if (!terms.length) return Response.json({ total: 0, results: [] }, { headers });
  const { results } = archiveView(researchEntries, { q });
  const ranked = results.map(({ title, tags, slug, subtitle, date }) => {
    const headline = compactTerm([title, ...tags].join("|"));
    return {
      slug, title, subtitle, date,
      direct: terms.every(term => headline.includes(term)),
    };
  }).sort((a, b) => Number(b.direct) - Number(a.direct));
  return Response.json({ total: ranked.length, results: ranked.slice(0, 3) }, { headers });
}
