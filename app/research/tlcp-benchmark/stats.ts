export const maxChars = 300000;
export const maxCount = 10000;
export const columns = "baseline_ms,candidate_ms";
export type Inputs = { baseline: string; candidate: string };
export type Sample = number | null;

function parseValue(token: string, position: string): Sample {
  if (/^x$/i.test(token)) return null;
  if (/^(?:\d+\.?\d*|\.\d+)$/.test(token)) {
    const n = Number(token);
    if (n >= 0.000001 && n <= 86400000) return n;
  }
  throw new Error(`${position}应为正数（0.000001 至 86400000 毫秒）或 X。`);
}

export function parseSeries(text: string, group: string): Sample[] {
  const tokens = text.trim().split(/[\s,，;；]+/).filter(Boolean);
  if (tokens.length > maxCount || text.length > maxChars) throw new Error(`${group}数据过长，每组最多 10,000 次。`);
  return tokens.map((token, i) => parseValue(token, `${group}第 ${i + 1} 项`));
}

export function parseCSV(text: string): Inputs {
  const lines = text.trim().split(/\r\n?|\n/);
  const fields = (line: string) => line.split(",").map(s => s.trim().replace(/^"([^"]*)"$/, "$1").trim());
  if (fields(lines[0]).join(",") !== columns) throw new Error("请按模板保留首行 baseline_ms,candidate_ms 和英文逗号。");
  const baseline: string[] = [], candidate: string[] = [];
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const pair = fields(lines[i]);
    if (pair.length !== 2) throw new Error(`第 ${i + 1} 行应包含两列。`);
    for (const [index, dest] of [baseline, candidate].entries()) {
      const token = pair[index];
      if (!token) continue;
      parseValue(token, `第 ${i + 1} 行第 ${index + 1} 列`);
      dest.push(token);
    }
  }
  if (!baseline.length && !candidate.length) throw new Error("文件里没有测量记录。");
  const values = { baseline: baseline.join("\n"), candidate: candidate.join("\n") };
  parseSeries(values.baseline, "基线组");
  parseSeries(values.candidate, "改造组");
  return values;
}

export function describe(samples: Sample[]) {
  const times = samples.filter((n): n is number => n !== null).sort((a, b) => a - b);
  const rank = (p: number) => times[Math.ceil(times.length * p) - 1] ?? null;
  return {
    attempts: samples.length, failures: samples.length - times.length,
    p50: rank(.5), p95: rank(.95),
  };
}

export function delta(a: Sample, b: Sample): number | null {
  return a && b ? (b - a) / a * 100 : null;
}

// Only fixed labels and validated numbers are passed to the spreadsheet.
export function reportCSV(samples: Sample[][], conditions: string[], demo: boolean) {
  const [a, b] = samples.map(describe);
  return [
    ["来源", "密钥交换", "认证", "计时范围", "组别", "尝试次数", "失败次数", "P50_ms", "P95_ms", "P50相对变化(%)", "P95相对变化(%)"],
    ...[a, b].map((s, i) => [
      demo ? "合成示例" : "用户输入", ...conditions, i ? "改造组" : "基线组", s.attempts, s.failures, s.p50, s.p95,
      i ? delta(a.p50, b.p50)?.toFixed(4) : "", i ? delta(a.p95, b.p95)?.toFixed(4) : "",
    ]),
  ].map(row => row.join(",")).join("\r\n") + "\r\n";
}
