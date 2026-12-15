import records from "../../../research/experiments/2026-12-14/results.jsonl?raw";
import { smtpAcceptanceCsv } from "../smtp";

const csv = smtpAcceptanceCsv(records);

export function GET() {
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="smtp-starttls-acceptance-2026-12-14.csv"',
      "X-Content-Type-Options": "nosniff",
    },
  });
}
