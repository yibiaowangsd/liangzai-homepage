"use client";

import { useState, type PointerEvent } from "react";
import { dial, rsaExample } from "./public-math";
import {
  advanceLetter, combineTerms, dialWalk, moveTerm, polynomial, startLetter, terms, type PowerAction,
} from "./public-desk-math";
import "./public-desk.css";

function position(index: number, radius: number) {
  const angle = 2 * Math.PI * index / dial.modulus;
  return [50 + radius * Math.sin(angle), 50 - radius * Math.cos(angle)].map(value => +value.toFixed(3));
}

const slots = Array.from({ length: dial.modulus }, (_, i) => position(i, 41));
const ticks = Array.from({ length: dial.modulus * 5 }, (_, i) => {
  const [x, y] = position(i / 5, 49);
  const [u, v] = position(i / 5, i % 5 ? 48 : 47);
  return <path key={i} d={`M${x} ${y}L${u} ${v}`} />;
});

export function ExchangeDesk() {
  const [a, setA] = useState(3);
  const [b, setB] = useState(4);
  const [cursor, setCursor] = useState(0);
  const [guess, setGuess] = useState<number | null>(null);
  const [hint, setHint] = useState(false);
  const walk = dialWalk(a, b, cursor);
  const { current, factor, product, next, quotient, handed, count, exchange, done } = walk;
  const sending = !handed && next === undefined;
  const choosing = next !== undefined;

  function move(to: number) {
    setCursor(to);
    setGuess(null);
    setHint(false);
  }
  function choose(value: number) {
    if (!choosing) return;
    if (value === next) move(cursor + 1);
    else setGuess(value);
  }
  const feedback = done ? `两人都得到 ${current}。换一个私数，再看两边的结果。`
    : sending ? `Alice 的公值是 ${exchange.A}。把它交给 Bob，取回他的公值。`
    : hint ? `${product} = ${quotient} × 11 + ${next}，在盘上点 ${next}。`
    : guess !== null ? `你选了 ${guess}。` + (quotient ? `从 ${product} 里减去 ${quotient} 个 11，再试一次。` : `${product} 小于 11，不用减，直接取这个数。`)
    : handed && count === 0 ? `收到 B = ${factor}。回到 1，这次每步都乘 ${factor}。`
    : count > 0 ? `落在 ${current}。再乘 ${factor}，点选新余数。`
    : "从 1 出发，点选乘积除以 11 的余数。";

  return <div className="hands-grid">
    <figure className="hands-board">
      <div className="pd-walk">
        <div className="pd-private">
          <label>Alice 的私数 a
            <select aria-label="Alice 的私数 a" value={a} onChange={event => { setA(+event.target.value); move(0); }}>
              {dial.alice.map(value => <option key={value}>{value}</option>)}
            </select>
          </label>
          <label>Bob 的私数 b
            <select aria-label="Bob 的私数 b" value={b} onChange={event => { setB(+event.target.value); move(0); }}>
              {dial.bob.map(value => <option key={value}>{value}</option>)}
            </select>
          </label>
        </div>
        <div className="pd-ring" role="group" aria-label="模 11 余数盘">
          <svg viewBox="0 0 100 100" aria-hidden="true" fill="none" stroke="#a9b4a7" strokeWidth=".34">
            <circle cx="50" cy="50" r="49.4" />
            <circle cx="50" cy="50" r="41" strokeDasharray=".6 1.1" />
            <circle cx="50" cy="50" r="31" />
            {ticks}
            {walk.marks.slice(1).map((value, index) => {
              const start = walk.marks[index];
              const large = (value - start + 11) % 11 > 5 ? 1 : 0;
              return <path className="pd-arc" key={`${cursor - count}-${index}`} pathLength="1"
                d={`M${slots[start].join(" ")}A41 41 0 ${large} 1 ${slots[value].join(" ")}`} />;
            })}
          </svg>
          {slots.map(([x, y], index) => <button type="button" key={index}
            aria-label={`选余数 ${index}`} disabled={!choosing} onClick={() => choose(index)}
            style={{ left: x + "%", top: y + "%" }}
            data-visited={walk.marks.includes(index)} data-current={current === index}
            data-hint={hint && next === index} data-error={guess === index}>
            {index}
          </button>)}
          <div className="pd-center">
            {choosing ? <>
              <small>{handed ? "求共享值" : "求公值"}　{count + 1} / {a}</small>
              <strong key={cursor}>{current} × {factor} = {product}</strong>
              <span>÷ 11 余几？</span>
            </> : sending ? <>
              <strong>A = {exchange.A}</strong>
              <button type="button" className="hands-action" onClick={() => move(cursor + 1)}>交换公值</button>
            </> : <>
              <small>共享值</small>
              <strong>{current}</strong>
              <span>两边结果一致</span>
            </>}
          </div>
        </div>
        <div className="pd-actions">
          <button type="button" className="hands-quiet" disabled={!cursor} onClick={() => move(cursor - 1)}>退回一步</button>
          {choosing && <button type="button" className="hands-quiet" aria-pressed={hint} onClick={() => setHint(!hint)}>{hint ? "收起提示" : "看取余算式"}</button>}
        </div>
        <p className="hands-feedback" role="status" data-miss={guess !== null && !hint}>{feedback}</p>
      </div>
    </figure>
    <div className="hands-notes">
      <h3>{done ? "相同的指数乘积" : sending ? "只传计算后的公值" : handed ? "换底数，私数不变" : "私数决定乘几次"}</h3>
      <p>{handed
        ? `Alice 用收到的 ${exchange.B} 作底数，连乘 ${a} 次。Bob 用收到的 ${exchange.A} 作底数，连乘 ${b} 次。每一步都对 11 取余。`
        : `约好底数 2，模数 11。Alice 把 2 连乘 ${a} 次，中途随时可以用余数替代乘积。Bob 也这样算，只是次数按他的私数 b 来定。`}</p>
      <div className="hands-formula">
        {done ? <>2<sup>{a} × {b}</sup> ≡ 2<sup>{b} × {a}</sup> ≡ {current} (mod 11)</>
          : <>{factor}<sup>{count}</sup> mod 11 = {current}</>}
      </div>
      <dl className="pd-ledger">
        <div><dt>Alice</dt><dd>{walk.marks.join(" → ")}</dd></div>
        <div><dt>Bob</dt><dd>{(handed ? exchange.fromAlice : exchange.right).join(" → ")}</dd></div>
      </dl>
      <p className="pd-foot">{done
        ? "对一个幂再取幂，两个指数相乘。a × b 和 b × a 相同，所以两边得到相同的余数。"
        : handed ? `两人只交换了 A = ${exchange.A} 和 B = ${exchange.B}。私数各自保留。`
        : "箭头两边是相邻两步的余数。mod 11 表示只取除以 11 后的余数。"}</p>
    </div>
  </div>;
}

function Mail({ sealed = false }: { sealed?: boolean }) {
  return <svg viewBox="0 0 92 68" fill="var(--sheet, #fffef9)" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
    {!sealed && <><path d="M6 27 46 3 86 27" /><path d="M17 48V11H75V48M25 18h32M25 24h40" /></>}
    <path d="M6 27V62H86V27L46 48Z" />
    <path d="M6 62 36 43M56 43 86 62" />
    {sealed && <><path d="M6 27H86L46 48Z" /><circle cx="46" cy="45" r="7" fill="currentColor" /></>}
  </svg>;
}

export function RsaDesk() {
  const [history, setHistory] = useState(() => [startLetter(7)]);
  const state = history[history.length - 1];
  const { message, ciphertext, exponent, residue, product, factors } = state;
  const { n, e, d } = rsaExample;
  const decrypt = ciphertext !== null;
  const base = ciphertext ?? message, target = decrypt ? d : e;
  const reached = exponent === target;
  const done = reached && decrypt;
  const cipher = ciphertext ?? (reached ? residue : null);

  function act(action: PowerAction) {
    const next = advanceLetter(state, action);
    if (next !== state) setHistory([...history, next]);
  }
  const feedback = done ? `收件人读到 ${residue}，与寄出的数字相同。可拖动滑块换一封信。`
    : reached ? `密文是 ${residue}。把它发给收件人，试试用私钥还原。`
    : exponent === 1 ? (decrypt ? `收到密文 ${ciphertext}，目标是 ${d} 次方。先试试平方。` : "从一次方开始。点“平方”把指数翻倍。")
    : exponent * 2 > target ? `再平方会超过目标。还差 ${target - exponent} 次，可以再乘 ${base}。`
    : `现在是 ${exponent} 次方。要算到 ${target} 次方，你打算翻倍还是加一？`;

  return <div className="hands-grid">
    <figure className="hands-board">
      <div className="pd-letter">
        <label className="pd-slider">待发数字
          <input type="range" aria-label="待发数字" min="0" max={n - 1} value={message}
            onChange={event => setHistory([startLetter(+event.target.value)])} />
          <b>{message}</b>
        </label>
        <div className="pd-mail">
          <div><Mail />原文 {message}</div>
          <i aria-hidden="true" data-sent={cipher !== null} />
          <div data-active={cipher !== null}><Mail sealed />密文 {cipher ?? "?"}</div>
          <i aria-hidden="true" data-sent={done} />
          <div data-active={done}><Mail />收到 {done ? residue : "?"}</div>
        </div>
        <div className="pd-target">
          <span>{decrypt ? "解密" : "加密"}　{base}<sup>{exponent}</sup> mod {n} = {residue}</span>
          <strong>指数　{exponent} / {target}</strong>
        </div>
        <div className="pd-factors" data-long={decrypt} aria-label={`已乘入 ${exponent} 个 ${base}，目标 ${target} 个`}>
          {Array.from({ length: target }, (_, i) => <span key={i} data-on={i < exponent} aria-hidden="true">{base}</span>)}
        </div>
        <div className="pd-operations">
          {reached ? (decrypt ? <strong>原文 {residue}</strong>
            : <button type="button" className="hands-action" onClick={() => act("send")}>发送密文 {residue}</button>)
            : <>
              <button type="button" className="hands-action" disabled={exponent * 2 > target} onClick={() => act("square")}>平方 <small>指数 × 2</small></button>
              <button type="button" className="hands-action" onClick={() => act("multiply")}>再乘 {base} <small>指数 + 1</small></button>
            </>}
          <button type="button" className="hands-quiet" disabled={history.length < 2} onClick={() => setHistory(history.slice(0, -1))}>退回一步</button>
        </div>
        <p className="hands-feedback" role="status">{feedback}</p>
      </div>
    </figure>
    <div className="hands-notes">
      <h3>{done ? "两个指数怎样配对？" : "每一步都只留余数"}</h3>
      <p>{done ? "先取 3 次方，再取 27 次方，相当于取 81 次方。55 = 5 × 11，和 55 互素的余数有 4 × 10 = 40 个。两个指数的乘积除以 40 恰好余 1。"
        : `每格是一个因数 ${base}。平方相当于把已有的因数再乘一遍，所以指数翻倍。每次乘完除以 ${n} 取余，下一步只需拿余数来乘。`}</p>
      <div className="hands-formula">
        {done ? <>3 × 27 = 2 × 40 + 1</> : <>{decrypt ? "原文" : "密文"} = {base}<sup>{target}</sup> mod {n}{reached && ` = ${residue}`}</>}
      </div>
      <dl className="pd-ledger">
        <div><dt>当前乘法</dt><dd>{factors ? `${factors[0]} × ${factors[1]} = ${product}` : `从 ${base} 开始`}</dd></div>
        <div><dt>除以 55</dt><dd>{product !== null ? `${product} = ${Math.floor(product / n)} × 55 + ${residue}` : `余数为 ${residue}`}</dd></div>
      </dl>
      {done && <details className="pd-proof">
        <summary>为什么 81 次方能还原？</summary>
        <p>先看除以 5 的余数。根据费马小定理，若原文 m 不是 5 的倍数，m⁴ 除以 5 余 1。因为 81 = 4 × 20 + 1，m⁸¹ 和 m 除以 5 的余数相同。若 m 是 5 的倍数，两者都余 0。</p>
        <p>再看 11。因为 81 = 10 × 8 + 1，同样的理由也成立。于是 m⁸¹ − m 同时是 5 和 11 的倍数，也就是 55 的倍数。</p>
      </details>}
      <p className="pd-foot">公钥为 (55, 3)，私钥为 (55, 27)。这里只演算整数，移动滑块会重新开始。</p>
    </div>
  </div>;
}

type Drag = { source: number; x: number; y: number; over: number | null };

function dropColumn(event: PointerEvent<HTMLButtonElement>) {
  const cell = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-pd-drop]");
  return cell && event.currentTarget.closest(".pd-polynomial")?.contains(cell)
    ? Number(cell.dataset.pdDrop) : null;
}

function TermArrow({ source }: { source: number }) {
  const x = 50 + source * 100;
  const target = source === 0 ? 350 : x - 100;
  const curve = source === 0 ? "M50 1C50 64 350 28 350 91" : `M${x} 1C${x} 35 ${target} 57 ${target} 91`;
  return <g className="pd-arrow" data-fold={source === 0}>
    <path d={curve} strokeWidth="7" stroke="var(--sheet, #fffef9)" fill="none" />
    <path d={curve} pathLength="1" stroke="currentColor" strokeWidth="2.5" fill="none" />
    <path d={`M${target - 5} 83l5 10 5 -10Z`} fill="currentColor" />
  </g>;
}

const startingTerms = [5, 1, 3, 9];

export function KemDesk() {
  const [values, setValues] = useState(startingTerms);
  const [selected, select] = useState(0);
  const [placed, place] = useState<number[]>([]);
  const [added, add] = useState<number[]>([]);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [miss, setMiss] = useState<number | null>(null);
  const { shifted, sum } = combineTerms(values);
  const adding = placed.length === 4;
  const complete = added.length === 4;
  const piece = moveTerm(selected, values[selected]);
  const last = placed[placed.length - 1], lastSum = added[added.length - 1];
  const offset = (index: number) => index === 3 ? 0 : index + 1;

  function pick(source: number) {
    if (placed.includes(source)) return;
    select(source);
    setMiss(null);
  }
  function put(source: number, column: number) {
    if (placed.includes(source)) return;
    if (moveTerm(source, values[source]).column !== column) {
      setMiss(column);
      return;
    }
    const updated = [...placed, source];
    place(updated);
    const remaining = terms.findIndex((_, index) => !updated.includes(index));
    select(remaining < 0 ? source : remaining);
    setMiss(null);
  }
  function undo() {
    if (added.length) add(added.slice(0, -1));
    else if (placed.length) {
      select(last);
      place(placed.slice(0, -1));
    }
    setMiss(null);
  }
  function begin(event: PointerEvent<HTMLButtonElement>, source: number) {
    if (!event.isPrimary || event.button !== 0 || placed.includes(source)) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pick(source);
    setDrag({ source, x: event.clientX, y: event.clientY, over: null });
  }
  function slide(event: PointerEvent<HTMLButtonElement>) {
    if (drag && event.currentTarget.hasPointerCapture(event.pointerId)) {
      setDrag({ source: drag.source, x: event.clientX, y: event.clientY, over: dropColumn(event) });
    }
  }
  function release(event: PointerEvent<HTMLButtonElement>) {
    if (!drag || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const column = dropColumn(event);
    setDrag(null);
    if (column !== null) put(drag.source, column);
  }
  const feedback = complete ? "合并完成。最后一排是 (x + 1)P 的四个系数。"
    : adding ? "移位完成。现在点每列的加号，把 P 和 xP 的同次项相加。"
    : miss !== null ? (piece.folded ? "最高次项要绕回常数列，系数同时变号。" : "乘 x 后次数增加 1。试试左边相邻的一列。")
    : placed.length ? `已放好 ${placed.length} 项。接着移动${terms[selected] === "1" ? "常数" : terms[selected]}项。`
    : "拖动上排数字到下排。也可以先点一个数字，再点它该去的位置。";

  return <div className="hands-grid">
    <figure className="hands-board">
      <div className="pd-polynomial">
        <div className="pd-row-label"><b>原式 P</b><span>{polynomial(values)}</span></div>
        <div className="pd-cells pd-source">
          {terms.map((term, index) => <div key={term}>
            <span>{term === "1" ? "常数" : term}</span>
            <button type="button" aria-pressed={!adding && selected === index} disabled={placed.includes(index)}
              aria-label={`移动${term === "1" ? "常数" : term}项，系数 ${values[index]}`}
              onClick={event => { if (event.detail === 0) pick(index); }}
              onPointerDown={event => begin(event, index)} onPointerMove={slide}
              onPointerUp={release} onLostPointerCapture={() => setDrag(null)}>
              {values[index]}
            </button>
          </div>)}
        </div>
        <div className="pd-shifts">
          <svg viewBox="0 0 400 94" preserveAspectRatio="none" aria-hidden="true">
            {placed.map(index => <TermArrow key={index} source={index} />)}
          </svg>
          {!placed.length && <span>× x</span>}
        </div>
        <div className="pd-cells">
          {terms.map((term, index) => {
            const filled = placed.includes(offset(index));
            return <button type="button" key={term} data-pd-drop={index} disabled={filled}
              data-over={drag?.over === index} data-miss={miss === index} data-fold={filled && index === 3}
              aria-label={`${term === "1" ? "常数" : term}列${filled ? "，系数 " + shifted[index] : "，放入系数"}`}
              onClick={() => put(selected, index)}>
              {filled ? shifted[index] : term === "1" ? "常数" : term}
            </button>;
          })}
        </div>
        <div className="pd-row-label"><b>乘积 xP</b><span>{adding ? polynomial(shifted) : `已放入 ${placed.length} / 4 项`}</span></div>
        {adding && <div className="pd-cells pd-add">
          {terms.map((term, index) => <button type="button" key={term} disabled={added.includes(index)}
            aria-label={`${term === "1" ? "常数" : term}项，${values[index]} 加 ${shifted[index]}`}
            onClick={() => add([...added, index])}>
            {added.includes(index) ? sum[index] : `${values[index]} + ${shifted[index]}`}
          </button>)}
        </div>}
        {drag && <div className="pd-ghost" aria-hidden="true" style={{ left: drag.x, top: drag.y }}>{values[drag.source]}</div>}
        <p className="hands-feedback" role="status" data-miss={miss !== null}>{feedback}</p>
        <div className="pd-actions">
          {!adding && <label className="pd-slider">改系数
            <input type="range" min="0" max="16" aria-label="调整所选项的系数" value={values[selected]}
              onChange={event => { setValues(values.map((value, i) => i === selected ? +event.target.value : value)); setMiss(null); }} />
            <b>{values[selected]}</b>
          </label>}
          {complete && <button type="button" className="hands-action" onClick={() => {
            setValues(sum);
            place([]);
            add([]);
            select(0);
          }}>用结果再算一轮</button>}
          <button type="button" className="hands-quiet" disabled={!placed.length} onClick={undo}>退回一步</button>
        </div>
      </div>
    </figure>
    <div className="hands-notes">
      <h3>{complete ? "两排相加，就是乘以 x + 1" : adding ? "次数相同，系数相加" : "为什么回到常数项？"}</h3>
      <p>{adding ? "把 (x + 1)P 拆成 xP + P。每列的系数相加，再除以 17 取余，结果总在 0 到 16 之间。"
        : "四个位置从左到右依次放三次项、二次项、一次项和常数。乘 x 后次数加一，向左移一格。这里约定 x⁴ + 1 = 0，所以 x⁴ 可以换成 −1。"}</p>
      <div className="hands-formula">
        {complete ? <>(x + 1)P = {polynomial(sum)}</>
          : added.length ? <>{values[lastSum]} + {shifted[lastSum]} ≡ {sum[lastSum]} (mod 17)</>
          : !adding && selected !== 0 ? <>{terms[selected]} × x = {terms[piece.column]}</>
          : <>{values[0]}x⁴ = {values[0] === 0 ? "0" : "−" + values[0]} ≡ {shifted[3]} (mod 17)</>}
      </div>
      <p>{added.length ? `这一列合并前是 ${values[lastSum] + shifted[lastSum]}。取余后，${lastSum === 3 ? "常数" : terms[lastSum]}项的系数是 ${sum[lastSum]}。`
        : values[0] ? `最高次项的系数 ${values[0]} 绕回时变成 −${values[0]}。加上 17，得到余数 ${shifted[3]}。`
        : "最高次项的系数是 0，绕回后常数项仍是 0。"}</p>
      <p className="pd-foot">这里只演示四项多项式的运算。ML-KEM 实际使用 256 个系数，x²⁵⁶ = −1，系数对 3329 取余。</p>
      <a className="pd-lab" href="/pqc-practice/index.html?algorithm=ml-kem&variant=768">去实验室运行 ML-KEM-768 →</a>
    </div>
  </div>;
}
