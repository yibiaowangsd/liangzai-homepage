"use client";

import { useState } from "react";
import { binary, double, hex } from "./block-math";
import { multiplyByX } from "./lesson-math";
import type { ChapterId } from "./chapters";
import "./math-notes.css";

function Coprime() {
  const [five, setFive] = useState(true);
  const [eleven, setEleven] = useState(true);
  const numbers = Array.from({ length: 55 }, (_, i) => i + 1);
  const removed = numbers.filter(n => (five && !(n % 5)) || (eleven && !(n % 11)));
  return <>
    <figure>
      <div className="math-grid">
        {numbers.map(n => <span key={n} data-out={removed.includes(n)}>{n}</span>)}
      </div>
      <figcaption>剩余 <b>{55 - removed.length}</b> 个数</figcaption>
    </figure>
    <div>
      <p>从 1 到 55，哪些数与 55 的最大公因数为 1？因为 55 = 5 × 11，划掉这两个素数的倍数，剩下的就都与 55 互素。</p>
      <div className="math-filter">
        <label><input type="checkbox" checked={five} onChange={e => setFive(e.target.checked)} />划掉 5 的倍数</label>
        <label><input type="checkbox" checked={eleven} onChange={e => setEleven(e.target.checked)} />划掉 11 的倍数</label>
      </div>
      <p>55 两边都算了一次，所以要补回 1。两项都勾上时，剩余的个数就是欧拉函数 φ(55)。</p>
      <output>55{five && " − 11"}{eleven && " − 5"}{five && eleven && " + 1"} = {55 - removed.length}</output>
    </div>
  </>;
}

function TimesTwo() {
  const [value, setValue] = useState(0x8c);
  const high = value >= 128;
  const rows = [value, (value << 1) & 255, high ? 0x1b : 0, double(value)];
  return <>
    <figure>
      <div className="math-bits">
        {rows.map((word, row) => <div key={row}>
          <span>{["输入", "左移", "异或", "结果"][row]}</span>
          {Array.from(binary(word), (bit, i) => row === 0
            ? <button key={i} aria-label={"第 " + (i + 1) + " 位"} aria-pressed={bit === "1"}
                onClick={() => setValue(value ^ (128 >> i))}>{bit}</button>
            : <span key={i} className="math-bit" data-on={bit === "1"}>{bit}</span>)}
          <code>{hex(word)}</code>
        </div>)}
      </div>
      <figcaption>点第一行的任一位，切换 0 和 1。右边是十六进制。</figcaption>
    </figure>
    <div>
      <p>把八个比特看成多项式的系数，最左边是 x⁷，最右边是常数项。乘以 02 就是乘以 x，每一位都向左挪一格。</p>
      <p>{high ? "移出去的 1 代表 x⁸。按照 AES 的约简规则，用 x⁴ + x³ + x + 1 替换它，对应二进制 00011011。把这八位和左移后的低八位异或。" :
        "最左边是 0，左移后没有 x⁸ 项。不需要再替换，结果就是左移后的八位，相当于异或 00。"}</p>
      <output>02 · {hex(value)} = {hex(rows[1])} ⊕ {hex(rows[2])} = {hex(rows[3])}</output>
    </div>
  </>;
}

const initial = [2, 3, 1, 5];
function Polynomial() {
  const [values, setValues] = useState(initial);
  const next = multiplyByX(values);
  return <>
    <figure>
      <svg className="math-poly" viewBox="0 0 402 206" role="img" aria-label={values.join("，") + " 变为 " + next.join("，")}>
        <defs>
          {["var(--accent)", "var(--rust)"].map((color,i) => <marker key={color} id={"math-tip-" + i}
            viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto">
            <path d="M0 0L10 5 0 10Z" fill={color} />
          </marker>)}
        </defs>
        {["1","x","x²","x³"].map((term,i) => <g key={term} transform={"translate(" + (51 + i * 100) + " 0)"}>
          <text y="14" fill="var(--muted)">{term}</text>
          {[values[i],next[i]].map((n,j) => <g key={j} transform={"translate(0 " + (53 + j * 124) + ")"}>
            <rect x="-36" y="-22" width="72" height="44" fill={i + j * 3 === 3 ? "#f5e5d9" : "#e4eee6"} />
            <text fill={i + j * 3 === 3 ? "var(--rust)" : "var(--accent)"}>{n}</text>
          </g>)}
        </g>)}
        <g strokeWidth="2.6" fill="none" key={values.join(".")}>
          {[51,151,251].map(a => <path key={a} d={"M" + a + " 77l99 74"} stroke="var(--accent)" markerEnd="url(#math-tip-0)" />)}
          <path d="M351 77C351 140 51 91 51 151" stroke="var(--rust)" markerEnd="url(#math-tip-1)" />
        </g>
      </svg>
      <figcaption>绿色向高一阶移动，朱红色从末尾绕回常数项。</figcaption>
    </figure>
    <div>
      <p>先看一个只有四格的例子。每格放一项的系数，乘以 x 就往右走一格。约定 x⁴ = −1，末项绕回第一格时要变号，再对 17 取余。</p>
      <output>{values[3]}x⁴ → −{values[3]} ≡ {next[0]} (mod 17)</output>
      <div className="math-filter">
        <button onClick={() => setValues(next)}>再乘一次 x</button>
        <button onClick={() => setValues(initial)}>复原</button>
      </div>
      <p>ML-KEM 实际使用 256 个系数，x²⁵⁶ = −1，系数对 3329 取余。图中只演示乘以 x 这一步。</p>
    </div>
  </>;
}

const notes = {
  rsa: ["为什么与 55 互素的数有 40 个？", Coprime],
  aes: ["列混合里的 02 乘一个字节，怎么算？", TimesTwo],
  kem: ["多项式乘以 x，最高次项去了哪里？", Polynomial],
} as const;

export default function MathNotes({ id, onOpen }: { id: ChapterId; onOpen: () => void }) {
  if (id !== "rsa" && id !== "aes" && id !== "kem") return null;
  const [question, Note] = notes[id];
  return <details className="math-notes" onToggle={event => { if (event.currentTarget.open) onOpen(); }}>
    <summary>{question}</summary>
    <div className="math-columns"><Note /></div>
  </details>;
}
