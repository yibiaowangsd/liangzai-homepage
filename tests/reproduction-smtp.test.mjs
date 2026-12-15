import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { smtpAcceptanceCsv } from "../app/research/smtp.ts";

test("SMTP acceptance sheet keeps all 32 fixture rows and empty retest columns", () => {
  const source = readFileSync("research/experiments/2026-12-14/results.jsonl", "utf8");
  const trials = source.trim().split(/\r?\n/).map(line => JSON.parse(line));
  const csv = smtpAcceptanceCsv(source);
  assert.equal(csv[0], "\uFEFF");
  assert.ok(csv.endsWith("\r\n"));
  const [headers, ...rows] = csv.slice(1, -2).split("\r\n").map(line =>
    line.slice(1, -1).split('","').map(cell => cell.replaceAll('""', '"')));
  assert.equal(rows.length, 32);
  assert.equal(trials.length, rows.length);
  const get = (row, name) => row[headers.indexOf(name)];
  rows.forEach((row, i) => {
    const trial = trials[i];
    assert.equal(row.length, headers.length);
    assert.equal(get(row, "results.jsonl 行号"), String(i + 1));
    assert.ok(get(row, "原始记录").endsWith("results.jsonl#L" + (i + 1)));
    assert.equal(get(row, "初始支持组"), "X25519MLKEM768 + X25519");
    assert.equal(get(row, "首包份额"), trial.offer === "both" ? "X25519MLKEM768 + X25519" : "X25519");
    assert.equal(get(row, "HRR 次数"), String(trial.hrr));
    assert.equal(get(row, "重试份额"), trial.hrr ? "X25519MLKEM768" : "");
    assert.equal(get(row, "成功协商组"), trial.selected?.toUpperCase() ?? "未记录");
    assert.equal(get(row, "最终 ServerHello 次数"), "1");
    assert.equal(get(row, "证书验证"), trial.hostname === "correct" ? "通过" : "主机名不匹配（62）");
    assert.equal(get(row, "加密 EHLO/250"), trial.smtp250 ? "成功" : "未成功");
    assert.match(get(row, "适用范围"), /未测试邮件投递/);
    assert.match(get(row, "样例环境"), /OpenSSL 3\.5\.10/);
    assert.deepEqual(row.slice(headers.indexOf("复测环境与版本"), headers.indexOf("样例环境")), Array(6).fill(""));
  });
  assert.equal(rows.filter(row => get(row, "成功协商组") === "未记录").length, 8);
});
