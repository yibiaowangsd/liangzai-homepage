"use client";

import { useState, type ReactNode } from "react";
import { dial, exchangeExample, kemSizes, letterExample, rsaExample } from "./public-math";
import "./public-key.css";

type Props = { step: number };
type Explanation = [title: string, text: string, arithmetic: ReactNode];

function Plate({ step, figure, notes, controls, caption }: Props & {
  figure: ReactNode;
  notes: Explanation[];
  controls: ReactNode;
  caption: ReactNode;
}) {
  const [title, text, arithmetic] = notes[step];
  return <div className="pk-plate">
    <div className="pk-spread">
      <figure className="pk-figure">{figure}<figcaption>{caption}</figcaption></figure>
      <div className="pk-aside">
        <div className="pk-lesson" key={step}>
          <h3>{title}</h3>
          <p>{text}</p>
          <div className="pk-equation">{arithmetic}</div>
        </div>
        <div className="pk-controls">{controls}</div>
      </div>
    </div>
  </div>;
}

// The arrowhead remains visible after the moving packet reaches the other side.
function Wire({ reverse = false, active, shown, children }: {
  reverse?: boolean; active: boolean; shown: boolean; children: ReactNode;
}) {
  return <div className="pk-wire" data-reverse={reverse} data-active={active} data-shown={shown}>
    <span>{children}</span>
    <div className="pk-thread" aria-hidden="true">{active && <i />}</div>
  </div>;
}

function point(value: number, radius: number) {
  const angle = value * 2 * Math.PI / dial.modulus;
  return {
    x: +(110 + radius * Math.sin(angle)).toFixed(3),
    y: +(110 - radius * Math.cos(angle)).toFixed(3),
  };
}

function ResidueDial({ trace, active, label }: { trace: number[]; active: boolean; label: string }) {
  const last = trace[trace.length - 1];
  const points = trace.map(value => point(value, 76));
  const path = points.map(({ x, y }) => x + "," + y).join(" ");
  return <svg className="pk-dial" viewBox="0 0 220 220" role="img" aria-label={label + "，余数依次为 " + trace.join("、")}>
    <circle cx="110" cy="110" r="108" className="pk-outline" />
    <circle cx="110" cy="110" r="76" className="pk-outline" />
    {Array.from({ length: dial.modulus }, (_, index) => {
      const text = point(index, 94), tick = point(index, 76);
      return <g key={index} className={index === last ? "pk-last" : undefined}>
        <circle cx={tick.x} cy={tick.y} r="2.5" fill="currentColor" />
        {index === last && <circle cx={text.x} cy={text.y} r="12" fill="currentColor" />}
        <text x={text.x} y={text.y} dy=".34em" textAnchor="middle">{index}</text>
      </g>;
    })}
    <g key={path} className={active ? "pk-trace" : undefined}>
      <polyline points={path} pathLength="1" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      {points.map(({ x, y }, i) => {
        const from = points[i - 1];
        const angle = from && Math.round(Math.atan2(y - from.y, x - from.x) * 180 / Math.PI);
        return <g key={i}>
          <circle cx={x} cy={y} r={i === trace.length - 1 ? 5 : 3.5} fill="currentColor" />
          {from && <path className="pk-direction" d="M-4 -4 4 0 -4 4Z" fill="currentColor"
            transform={`translate(${(from.x + x) / 2} ${(from.y + y) / 2}) rotate(${angle})`} />}
        </g>;
      })}
    </g>
  </svg>;
}

export function Exchange({ step }: Props) {
  const [a, setA] = useState(3);
  const [b, setB] = useState(4);
  const { left, right, A, B, fromBob, fromAlice, aliceValue, bobValue } = exchangeExample(a, b);
  const shared = step >= 4;
  const notes: Explanation[] = [
    ["先约定两个数", "两人约定用素数 11 和底数 2。每次相乘后，只保留除以 11 的余数。算式里的 mod 就是取余。", <>p = 11，g = 2<br />16 mod 11 = 5</>],
    ["各自决定乘几次", "Alice 选私数 a，Bob 选私数 b。两人都从 1 出发，私数决定要连续乘多少次 2。", <>a = {a}，b = {b}<br />起点都是 1</>],
    ["每乘一次，落一个点", "沿着盘上的线从 1 开始读。Alice 和 Bob 分别把最后的余数记作 A 和 B，这两个值可以公开。", <>A = 2<sup>{a}</sup> mod 11 = {A}<br />B = 2<sup>{b}</sup> mod 11 = {B}</>],
    ["交换算出的余数", "Alice 把 A 发给 Bob，Bob 把 B 发给 Alice。私数 a 和 b 各留在自己的手里。", <>Alice 收到 B = {B}<br />Bob 收到 A = {A}</>],
    ["换个底数，再走一遍", "两人重新从 1 出发。这回以对方发来的数作底数，仍按自己的私数决定乘几次。", <>B<sup>{a}</sup> mod 11 = {aliceValue}<br />A<sup>{b}</sup> mod 11 = {bobValue}</>],
    ["为什么余数相同？", "连续两次乘方，指数相乘。Alice 这边的指数是 b × a，Bob 那边是 a × b。两边除以 11，余数相同。", <>(2<sup>{b}</sup>)<sup>{a}</sup> = (2<sup>{a}</sup>)<sup>{b}</sup> = 2<sup>{a * b}</sup><br />2<sup>{a * b}</sup> mod 11 = {aliceValue}</>],
  ];
  const person = (name: string, power: number, marks: number[], variable: string, base: number) => {
    const trace = step === 0 ? [1, 2] : step === 1 ? [1] : marks;
    return <div className="pk-person">
      <div className="pk-name">{name}<span key={step === 1 ? "chosen" : "label"}>{step === 0 ? "g = 2" : variable + " = " + power}</span></div>
      <ResidueDial trace={trace} active={step === 0 || step === 2 || step === 4} label={name} />
      <div className="pk-residue" key={trace.join(".")}>
        {step < 2 ? step ? <>连乘 {power} 次</> : <>1 × 2 = 2</> : <>{base}<sup>{power}</sup> mod 11 = <b>{trace[trace.length - 1]}</b></>}
      </div>
    </div>;
  };
  return <Plate step={step} notes={notes}
    figure={<div className="pk-exchange">
      <div className="pk-dials">
        {person("Alice", a, shared ? fromBob : left, "a", shared ? B : 2)}
        {person("Bob", b, shared ? fromAlice : right, "b", shared ? A : 2)}
      </div>
      {step < 5 ? <div className="pk-crossing">
        <Wire shown={step >= 3} active={step === 3}>A{step >= 2 ? " = " + A : " · 公值"}</Wire>
        <Wire shown={step >= 3} active={step === 3} reverse>B{step >= 2 ? " = " + B : " · 公值"}</Wire>
      </div> : <div className="pk-equal"><span>{aliceValue}</span>共享值相同<span>{bobValue}</span></div>}
    </div>}
    controls={<div className="pk-choices">
      <label>Alice 的 a<select value={a} onChange={event => setA(+event.target.value)}>
        {dial.alice.map(number => <option key={number}>{number}</option>)}
      </select></label>
      <label>Bob 的 b<select value={b} onChange={event => setB(+event.target.value)}>
        {dial.bob.map(number => <option key={number}>{number}</option>)}
      </select></label>
    </div>}
    caption={step < 2
      ? `从 1 出发。Alice 连乘 ${a} 次，Bob 连乘 ${b} 次。`
      : <span className="pk-steps">
        <span>Alice　{(shared ? fromBob : left).join(" → ")}</span>
        <span>Bob　{(shared ? fromAlice : right).join(" → ")}</span>
      </span>}
  />;
}

function DrawnKey({ secret }: { secret: boolean }) {
  return <svg className="pk-key" viewBox="0 0 180 70" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round">
    <path d="M56 29a25 25 0 1 0 0 12h111V29Z" fill="#fffef9" />
    <circle cx="30" cy="35" r="16" />
    <circle cx="30" cy="35" r="5" />
    <path d="M55 33H161M64 23v24h7V23zM76 26v18" />
    <path d={secret ? "M113 41v16h8v-9h7v12h13V47h10v10h9V41Z" : "M113 41v10h9v9h10V49h8v7h8V46h6v13h8V41Z"} />
    <path d="M19 12l-8 8m9-3-9 9m7-1-10 10m8-2-8 8m8-1-6 6m8 0-4 4" strokeWidth="1.2" />
  </svg>;
}

function Letter({ sealed }: { sealed: boolean }) {
  return <svg className="pk-letter" viewBox="0 0 86 64" aria-hidden="true" fill="#fffef9" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
    {!sealed && <><path d="M7 24 43 3l36 21" /><path d="M17 47V11h52v36M25 17h31m-31 6h36" /></>}
    <path d="M7 24v35h72V24L43 46Z" />
    <path d="M7 59 34 41m18 0 27 18" />
    {sealed && <><path d="M7 24h72L43 46Z" /><circle cx="43" cy="43" r="7" fill="currentColor" /><circle cx="43" cy="43" r="4" stroke="#fffef9" strokeWidth="1" /></>}
  </svg>;
}

export function Rsa({ step }: Props) {
  const [message, setMessage] = useState(7);
  const { ciphertext, received } = letterExample(message);
  const { p, q, n, phi, e, d } = rsaExample;
  const notes: Explanation[] = [
    ["收件人先选两个素数", "收件人选两个不同的素数，准备生成一对密钥。为了能在纸上验算，这里取 5 和 11。", <>p = {p}，q = {q}</>],
    ["两把钥匙共用一个模数", "两个素数相乘得到 n。再把它们各减 1 后相乘，得到配对指数时要用到的 φ(n)。", <>n = 5 × 11 = {n}<br />φ(n) = 4 × 10 = {phi}</>],
    ["让指数配成一对", "取公开指数 e 为 3，私有指数 d 为 27。两个指数相乘，再除以 40，余数正好是 1。", <>e × d = 3 × 27 = 81<br />81 = 2 × 40 + 1</>],
    ["寄件人拿到公钥", "收件人把模数 n 和公开指数 e 告诉寄件人。私有指数 d 留在收件人手里，等信到了再用。", <>公钥 (n, e) = ({n}, {e})<br />私钥 (n, d) = ({n}, {d})</>],
    ["把数字封进信里", "寄件人把消息 m 的三次方除以 55，取余数作为密文 c 寄出。这里的 3 和 55 都来自公钥。", <>c = {message}<sup>{e}</sup> mod {n}<br />= {message ** e} mod {n} = {ciphertext}</>],
    ["收件人读到原文", "收件人算出密文的 27 次方，再除以 55 取余。拖动下方滑块，看看原文和密文怎样一起变化。", <>m = {ciphertext}<sup>{d}</sup> mod {n} = {received}</>],
  ];
  return <Plate step={step} notes={notes}
    figure={<div className="pk-rsa">
      <div className="pk-primes"><span>{p}</span>×<span>{q}</span>=<span key={step === 1 ? "formed" : "n"}>{step >= 1 ? n : "?"}</span></div>
      <div className="pk-fork" aria-hidden="true" data-shown={step >= 1} />
      <div className="pk-keys">
        {[false, true].map(secret => <div key={String(secret)} className="pk-key-side" data-shown={step >= 2} data-active={secret ? step === 5 : step === 3 || step === 4}>
          <DrawnKey secret={secret} />
          <strong>{secret ? "私钥" : "公钥"} {step >= 2 ? `(${n}, ${secret ? d : e})` : secret ? "(n, d)" : "(n, e)"}</strong>
          <span>{secret ? "收件人保留" : step < 3 ? "准备交给寄件人" : "寄件人持有"}</span>
        </div>)}
      </div>
      <div className="pk-post" key={message}>
        <div><Letter sealed={false} />明文 {message}</div>
        <Wire active={step === 4} shown={step >= 4}>加密</Wire>
        <div data-shown={step >= 4}><Letter sealed />密文 {step >= 4 ? ciphertext : "?"}</div>
        <Wire active={step === 5} shown={step === 5}>解密</Wire>
        <div data-shown={step === 5}><Letter sealed={false} />原文 {step === 5 ? received : "?"}</div>
      </div>
    </div>}
    controls={<label className="pk-message">待发数字 m <output>{message}</output>
      <input type="range" min="0" max={n - 1} step="1" value={message} aria-label="待发数字 m" onChange={event => setMessage(+event.target.value)} />
    </label>}
    caption="这封信只装一个整数，取值范围是 0 到 54。"
  />;
}

function Terminal({ filled, size }: { filled: boolean; size: number }) {
  return <svg className="pk-terminal" viewBox="0 0 150 106" role="img" aria-label={filled ? "已得到 " + size + " 字节的共享密钥" : "等待共享密钥"}>
    <g fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="8" y="4" width="134" height="78" rx="4" />
      <rect x="15" y="11" width="120" height="56" rx="2" />
      <path d="M58 82v12h34V82m-52 18h70m-91-26h17m4 0h5m73 0h10" />
    </g>
    <g key={String(filled)} fill={filled ? "currentColor" : "none"} stroke={filled ? "none" : "#c6cbbf"} className={filled ? "pk-loaded" : ""}>
      {Array.from({ length: size }, (_, index) =>
        <rect key={index} x={24 + index % 8 * 13} y={17 + Math.floor(index / 8) * 12} width="10" height="8" />)}
    </g>
  </svg>;
}

export function Kem({ step }: Props) {
  const [variant, setVariant] = useState<keyof typeof kemSizes>(768);
  const { ek, dk, c, K } = kemSizes[variant];
  const notes: Explanation[] = [
    ["Bob 生成一对密钥", "Bob 在本机生成封装公钥 ek 和解封装私钥 dk。切换 ML-KEM 的参数集，看看两把钥匙各有多长。", <>KeyGen() → (ek, dk)<br />ek 为 {ek} B，dk 为 {dk} B</>],
    ["Alice 只需收到公钥", "Bob 把封装公钥交给 Alice。她可以用它封装一把共享密钥。解封装私钥从始至终都留在 Bob 这里。", <>Bob → Alice<br />ek · {ek} 字节</>],
    ["封装一次，得到两份结果", "Alice 用收到的公钥和本机生成的随机数做封装。她会得到一把共享密钥 K 和一段可发送的密文 c。", <>Encaps(ek) → (K, c)<br />K 为 {K} B，c 为 {c} B</>],
    ["送回去的只有密文", "Alice 把密文发给 Bob，自己保留 K。把公钥和密文的字节数相加，就知道两人来回传了多少数据。", <>{ek} + {c} = {ek + c} 字节<br />仅计公钥与密文</>],
    ["Bob 用私钥解封装", "Bob 把第一步保留的私钥 dk 和收到的密文 c 交给解封装算法，在本机得到共享密钥 K′。", <>Decaps(dk, c) → K′<br />K′ 为 {K} 字节</>],
    ["核对两端的共享密钥", "Bob 得到的 K′ 与 Alice 的 K 相同。换一组参数，公钥和密文的长度会变，共享密钥仍是 32 字节。", <>K′ = K<br />{K} × 8 = {K * 8} 比特</>],
  ];
  return <Plate step={step} notes={notes}
    figure={<div className="pk-kem" key={variant}>
      <div className="pk-stations">
        <div>
          <div className="pk-name">Bob<span>解封装方</span></div>
          <Terminal filled={step >= 4} size={K} />
          <strong>{step >= 4 ? `K′ · ${K} B` : `dk · ${dk} B`}</strong>
          <small>{step === 3 ? "已收到密文" : "私钥留在本机"}</small>
        </div>
        <div>
          <div className="pk-name">Alice<span>封装方</span></div>
          <Terminal filled={step >= 2} size={K} />
          <strong>{step >= 2 ? `K · ${K} B` : step === 1 ? `ek · ${ek} B` : "等待公钥"}</strong>
          <small>{step >= 3 ? "已送回密文" : step === 2 ? "已生成密文" : step === 1 ? "已收到公钥" : "准备封装"}</small>
        </div>
      </div>
      <div className="pk-transfer">
        <Wire shown={step >= 1} active={step === 1}>公钥 ek · {ek} B</Wire>
        <Wire shown={step >= 3} active={step === 3} reverse>密文 c · {c} B</Wire>
      </div>
      <div className="pk-balance">{step === 5 ? <b>K′ = K</b> : <>ML-KEM-{variant}</>}</div>
    </div>}
    controls={<div className="pk-variants">
      <label>参数集<select value={variant} onChange={event => setVariant(+event.target.value as keyof typeof kemSizes)}>
        {Object.keys(kemSizes).map(size => <option key={size} value={size}>ML-KEM-{size}</option>)}
      </select></label>
      <a href={`/pqc-practice/index.html?algorithm=ml-kem&variant=${variant}`}>在实验室运行 ML-KEM-{variant} <span aria-hidden="true">→</span></a>
    </div>}
    caption="每格代表 1 字节。图中只显示长度，实际运算请前往实验室。"
  />;
}
