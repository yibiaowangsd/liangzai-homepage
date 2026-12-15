import { researchEntries } from "../../entries";
import { researchBrief } from "../../reproduction";

export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const entry = researchEntries.find(item => item.slug === slug);
  if (!entry) return new Response("研究未找到", { status: 404 });
  return new Response(researchBrief(entry), {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="${entry.slug}.md"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
