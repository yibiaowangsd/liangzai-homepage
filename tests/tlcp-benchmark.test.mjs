import test from "node:test";
import assert from "node:assert/strict";
import { columns, delta, describe, parseSeries, parseCSV, reportCSV } from "../app/research/tlcp-benchmark/stats.ts";

test("TLCP counts failed attempts separately and uses nearest rank", () => {
  const raw = parseSeries(" 2,4.4， 3; 1\nX x", "a");
  assert.deepEqual(describe(raw), { attempts: 6, failures: 2, p50: 2, p95: 4.4 });
  assert.deepEqual(raw, [2, 4.4, 3, 1, null, null]);
  assert.equal(describe(Array.from({ length: 20 }, (_, i) => i + 1)).p95, 19);
  assert.equal(describe([null]).p95, null);
  assert.equal(describe([]).p50, null);
  assert.equal(delta(4, 4.5), 12.5);
  assert.equal(delta(4, 3), -25);
  assert.equal(delta(null, 1), null);
});

test("TLCP local CSV accepts BOM, quoted numbers, and unequal sample counts", () => {
  const data = parseCSV('\ufeff' + columns + '\r\n1,"3.5"\r\nX,\n,4\n,5\n');
  assert.deepEqual(data, { baseline: "1\nX", candidate: "3.5\n4\n5" });
  assert.throws(() => parseCSV("badheader\n2,3"), /首行/);
  assert.throws(() => parseCSV(columns + "\n1,2,3"), /两列/);
  assert.throws(() => parseCSV(columns + "\n1,=22"), /第 2 行第 2 列/);
  assert.throws(() => parseCSV(columns + "\n,"), /没有测量/);
  for (const token of ["-1", "0", "NaN", "=1+2", "Infinity", "0x20", "1.3ms", "1e309"]) {
    assert.throws(() => parseSeries(token, "基线组"), /基线组第 1 项/);
  }
  assert.throws(() => parseSeries("1 ".repeat(10001), "A"), /最多/);
});

test("TLCP comparison exports preserve conditions, provenance and missing results", () => {
  const report = reportCSV([[4, null], [5]], ["ECDHE", "双向认证", "纯握手"], true);
  assert.match(report, /合成示例,ECDHE,双向认证,纯握手,基线组,2,1,4,4,,/);
  assert.match(report, /改造组,1,0,5,5,25.0000,25.0000/);
  const missing = reportCSV([[null], [2]], ["ECC", "单向认证", "首连全程"], false);
  assert.match(missing, /用户输入,ECC,单向认证,首连全程,改造组,1,0,2,2,,/);
  assert.doesNotMatch(missing, /NaN|Infinity|null|undefined/);
});
