"use client";

import { useState } from "react";
import RecordResult from "./RecordResult";
import {
  columns, delta, describe, parseCSV, parseSeries, reportCSV, type Inputs, type Sample,
} from "./stats";

const startPoints = ["加载证书前", "发起 TCP 连接", "开始握手", "握手完成"];
const timing = ["首连全程", "纯握手"];
const example = {
  baseline: "4.1, 4.3, 4.0, 4.2, 3.9, 4.5, 4.6, 4.1, 4.2, 4.4",
  candidate: "4.5, 4.7, 4.4, 4.9, 4.2, 5.3, 4.5, 4.3, 4.6, X",
};
const empty = { baseline: "", candidate: "" };
const labels = ["基线组", "改造组"];

function download(name: string, csv: string) {
  const href = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = href;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(href), 1000);
}

function duration(ms: Sample) {
  return ms === null ? "—" : String(Number(ms.toPrecision(7)));
}

function difference(percent: Sample) {
  if (percent === null) return "—";
  if (percent !== 0 && Math.abs(percent) < 0.005) return percent < 0 ? "−<0.01%" : "+<0.01%";
  return (percent > 0 ? "+" : "") + percent.toFixed(2) + "%";
}

function compute(inputs: Inputs) {
  try {
    return { samples: [parseSeries(inputs.baseline, labels[0]), parseSeries(inputs.candidate, labels[1])], error: "" };
  } catch (e) {
    return { samples: [[], []], error: (e as Error).message };
  }
}

export default function Comparison() {
  const [exchange, setExchange] = useState("ECC");
  const [auth, setAuth] = useState("双向认证");
  const [scope, setScope] = useState(timing[0]);
  const [inputs, setInputs] = useState(empty);
  const [demo, setDemo] = useState(false);
  const [fileMessage, setFileMessage] = useState("");
  const [pending, setPending] = useState(false);
  const shown = demo ? example : inputs;
  const { samples, error } = compute(shown);
  const [a, b] = samples.map(describe);
  const maximum = Math.max(a.p95 ?? 0, b.p95 ?? 0);
  const start = scope === timing[0] ? 0 : 2;

  async function importData(file: File) {
    setPending(true);
    try {
      if (file.size > 1000000) throw new Error("请使用 1 MB 以内的 CSV 文件。");
      const values = parseCSV(await file.text());
      setInputs(values);
      setFileMessage("已导入两列样本，请核对计时范围与测试条件。");
    } catch (e) {
      setFileMessage(`导入失败，原有样本已保留。${(e as Error).message}`);
    } finally {
      setPending(false);
    }
  }

  const summary = [a, b].map((group, i) =>
    `${labels[i]}尝试 ${group.attempts} 次，失败 ${group.failures} 次，P50 为 ${duration(group.p50)} ms，P95 为 ${duration(group.p95)} ms。`);
  summary.push(`改造后相对基线的变化为 P50 ${difference(delta(a.p50, b.p50))}，P95 ${difference(delta(a.p95, b.p95))}。仅统计成功样本。`);
  return <>
    <section className="tlcp-conditions" aria-label="选择测试条件">
      <div className="tlcp-controls">
        <label>密钥交换<select value={exchange} onChange={e => setExchange(e.target.value)}>
          <option>ECC</option><option>ECDHE</option>
        </select></label>
        <label>身份认证<select value={auth} onChange={e => setAuth(e.target.value)}>
          <option>双向认证</option><option>单向认证</option>
        </select></label>
        <label>计时范围<select value={scope} onChange={e => setScope(e.target.value)}>
          {timing.map(t => <option key={t}>{t}</option>)}
        </select></label>
      </div>
      <ol aria-label={`客户端计时，从${startPoints[start]}到握手完成`} className="tlcp-line">
        {startPoints.map((point, i) => <li key={point} data-active={i >= start || undefined}>
          <span>T{i}</span>{point}
        </li>)}
      </ol>
    </section>
    <div className="tlcp-workspace">
      <section>
        <header>
          <h2>连接样本</h2>
          <button type="button" disabled={pending} onClick={() => setDemo(!demo)}>{demo ? "返回我的样本" : "查看算例"}</button>
        </header>
        <p className="tlcp-hint">{demo ? "以下为合成数据，仅供演示。" : "以毫秒为单位，失败填 X。用逗号、空格或换行分隔。"}</p>
        {(["baseline", "candidate"] as const).map((key, i) =>
          <label className="tlcp-in" key={key}>{labels[i]}<textarea
            rows={2} readOnly={demo || pending} spellCheck={false}
            value={shown[key]} onChange={e => {
              setInputs({ ...inputs, [key]: e.target.value });
              setFileMessage("");
            }}
            placeholder={i ? "例如 4.5, 4.7, X, 4.9" : "例如 4.1, 4.3, 4.0, 4.2"} />
          </label>
        )}
        {!demo && <div className="tlcp-files">
          <button type="button" onClick={() => download("tlcp-template.csv", columns + "\r\n")}>下载 CSV 模板</button>
          <label>从 CSV 导入<input type="file" accept=".csv,text/csv" disabled={pending}
            onChange={event => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void importData(file);
            }} /></label>
        </div>}
        <p className="tlcp-hint" role="status">{error || (!demo && fileMessage) || "数据只在本地计算，刷新页面后清空。导入会覆盖两组样本。"}</p>
      </section>
      <section aria-label="统计结果">
        <header>
          <h2>时延对比</h2>
          <button type="button" disabled={!a.attempts || !b.attempts || pending}
            onClick={() => download(demo ? "tlcp-example.csv" : "tlcp-report.csv", reportCSV(samples, [exchange, auth, scope], demo))}>导出对比 CSV</button>
        </header>
        <p className="tlcp-hint">{demo && "合成算例 · "}{exchange} · {auth} · {scope}（T3 − T{start}）</p>
        <div aria-live="polite" aria-atomic="true">
          <table>
            <thead><tr><th scope="col">指标</th><th scope="col">基线组</th><th scope="col">改造组</th><th scope="col">变化</th></tr></thead>
            <tbody>
              {[["尝试", "attempts"], ["失败", "failures"]].map(([name, key]) => <tr key={key}>
                <th scope="row">{name}</th>
                {[a, b].map((s, i) => <td key={i}>{s.attempts ? (key === "attempts" ? s.attempts : s.failures) : "—"}</td>)}
                <td>—</td>
              </tr>)}
              {(["p50", "p95"] as const).map(k => <tr key={k}>
                <th scope="row">{k.toUpperCase()} <small>ms</small></th>
                {[a, b].map((s, i) => <td key={i}>{duration(s[k])}
                  <span aria-hidden="true" className="tlcp-bar" style={{width: maximum ? (s[k] || 0) / maximum * 100 + "%" : 0}} />
                </td>)}
                <td>{difference(delta(a[k], b[k]))}</td>
              </tr>)}
            </tbody>
          </table>
          <p className="tlcp-hint">
            {error ? "请检查输入后再比较。" : !a.attempts || !b.attempts
              ? "输入两组样本后自动计算。切换测试条件只更改标注，请同时核对样本。"
              : !a.p50 || !b.p50 ? "至少一组没有成功样本，无法计算相对变化。"
              : "变化相对基线计算，正值表示时延增加。分位数只统计成功样本。"}
          </p>
        </div>
        {!demo && !pending && a.attempts > 0 && b.attempts > 0 && <RecordResult
          title={`TLCP · ${exchange} · ${auth} · ${scope}`}
          evidence={summary.join("\n")}
        />}
        <a href="#method">查看复测方法</a>
      </section>
    </div>
  </>;
}
