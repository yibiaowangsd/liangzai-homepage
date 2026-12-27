"use client";

import { useReducer, useState, type KeyboardEvent } from "react";
import { alphabet, rotorLetters, vigenereTrace, wiring } from "./classical-math";
import {
  firstMachine, firstRibbon, keywords, lookup, newSquare, ribbonLayout, ribbonMessage,
  runMachine, squareMessage, squareWindow, writeLetter, type Lookup,
} from "./classical-desk-state";
import "./classical-desk.css";

function WrappedRod({ letters, column }: { letters: string[]; column?: number }) {
  const band = 360 / letters.length;
  return <svg className="cd-rod" viewBox="0 0 480 82" aria-hidden="true">
    <g fill="none" stroke="#8c714d">
      <path d="M28 11H451a16 30 0 1 1 0 60H28a16 30 0 1 1 0-60Z" fill="#efdfbd" strokeWidth="1.6" />
      {Array.from({ length: 9 }, (_, i) => <path key={i} opacity=".48"
        d={`M${25 - 10 * Math.sin(i * Math.PI / 8)} ${17 + i * 6}q42 ${i % 2 ? 4 : -3} 141 0t130 0t155 0`} />)}
      <ellipse cx="451" cy="41" rx="16" ry="30" fill="#dbc295" strokeWidth="1.5" />
      <ellipse cx="451" cy="41" rx="10" ry="23" />
      <ellipse cx="451" cy="41" rx="5" ry="13" />
    </g>
    {letters.map((letter, i) => {
      const x = 60 + i * band;
      return <g key={i}>
        <path d={`M${x - 8} 8h${band}q14 32 16 66h-${band}q-2 -34 -16 -66Z`}
          fill={column === i ? "#d6e9dc" : "#fff8e7"} stroke="#9e8b69" strokeWidth="1.2" />
        <path d={`M${x + 7} 65h${band}l1 8h-${band}Z`} fill="#92713a" opacity=".13" />
        <text key={letter} x={x + band / 2} y="42" fill={column === i ? "var(--accent)" : "var(--ink)"}>{letter}</text>
      </g>;
    })}
  </svg>;
}

export function ScytaleDesk() {
  const [ribbon, setRibbon] = useState(firstRibbon);
  const [preview, setPreview] = useState<number | null>(null);
  const [hint, setHint] = useState(false);
  const { rows, count, miss } = ribbon;
  const { turns, cells, slots, current, written, ciphertext } = ribbonLayout(ribbon);
  const target = current || cells[cells.length - 1];
  const start = target.row * turns;
  const face = cells.slice(start, start + turns).map(cell => cell.letter);
  const wrong = miss === null ? undefined : slots[miss];
  const previous = cells[count - 1];

  function place(index: number) {
    setRibbon(value => writeLetter(value, index));
    setPreview(null);
    setHint(false);
  }

  return <div className="hands-grid">
    <figure className="hands-board cd-ribbon" data-rows={rows}>
      <div className="cd-tools">
        <div className="cd-switch" role="group" aria-label="每圈格数">
          <span>每圈</span>
          {[3, 4].map(n => <button type="button" key={n} aria-pressed={rows === n}
            onClick={() => {
              setRibbon({ rows: n, count, miss: null });
              setHint(false);
              setPreview(null);
            }}>{n} 格</button>)}
        </div>
        <span>已写 {count} / {cells.length}</span>
      </div>
      <WrappedRod letters={face} column={current?.column} />
      <div className="cd-surface" role="group" aria-label="棒面展开图">
        {Array.from({ length: turns }, (_, i) => <small key={i}>第 {i + 1} 圈</small>)}
        {cells.map((cell, index) => <div key={index}
          data-current={current === cell} data-placed={index < count}
          data-miss={miss === cell.stripIndex} data-preview={preview === cell.stripIndex}>
          {!cell.column && <small>{cell.row + 1} 行</small>}
          <span>{cell.letter}</span>
          {index < count && <sup>{cell.stripIndex + 1}</sup>}
        </div>)}
      </div>
      <div className="cd-tape-title">
        {current ? <span>把 <b>{current.letter}</b> 放到纸带的第几格？</span> : <span>从第 1 格开始读密文</span>}
        <button type="button" className="cd-text" disabled={!count} onClick={() => {
          setRibbon({ rows, count: count - 1, miss: null });
          setHint(false);
          setPreview(null);
        }}>撤回一字</button>
      </div>
      <div className="cd-tape" role="group" aria-label="展开的纸带" onPointerLeave={() => setPreview(null)}>
        {slots.map(({ letter, column }, i) => <button key={i} type="button"
          disabled={written[i]} data-start={i % rows === 0} data-alt={column % 2 === 1}
          data-error={i === miss} data-last={i === previous?.stripIndex} data-hint={hint && current?.stripIndex === i}
          aria-label={`第 ${i + 1} 格${written[i] ? "，已写 " + letter : ""}`}
          onPointerEnter={event => { if (event.pointerType === "mouse") setPreview(i); }}
          onFocus={() => setPreview(i)} onBlur={() => setPreview(null)}
          onClick={() => place(i)}>
          <small>{i + 1}</small>
          {written[i] ? <strong>{letter}</strong> : <span aria-hidden="true" />}
        </button>)}
      </div>
      <figcaption className="hands-feedback" data-miss={!!wrong} role="status" aria-atomic="true">
        {!current ? "12 个字母都写好了。换一下每圈格数，比较两条密文。" :
          wrong ? `第 ${wrong.stripIndex + 1} 格在第 ${wrong.column + 1} 圈、第 ${wrong.row + 1} 行。${current.letter} 要放在第 ${current.column + 1} 圈、第 ${current.row + 1} 行。` :
          previous ? `${previous.letter} 已写入第 ${previous.stripIndex + 1} 格。${current.column ? "同一行向右一列，要跨过一整圈。" : "换行了，回到第一圈的下一格。"}` :
          "先点第 1 格写入 M。每写完一行，就转动棒身继续写。"}
      </figcaption>
    </figure>
    <div className="hands-notes">
      <h3>{current ? "一列就是一圈" : "横着写，竖着读"}</h3>
      <p>纸带每绕一圈占 {rows} 格。沿棒身向右写一个字母，纸带上的位置就往后移 {rows} 格。换行时，回到第一圈的下一格。</p>
      <div className="hands-formula cd-calculation">
        <span>格号 = (列号 − 1) × 每圈格数 + 行号</span>
        <b>({target.column + 1} − 1) × {rows} + {target.row + 1} = {hint || !current ? target.stripIndex + 1 : "?"}</b>
      </div>
      {current ? <>
        <p>{current.letter} 在第 {current.row + 1} 行、第 {current.column + 1} 列。{current.column ? `前 ${current.column} 圈占了 ${current.column * rows} 格，再加上行号 ${current.row + 1}。` : "第一圈从第 1 格开始，行号就是格号。"}</p>
        <button type="button" className="hands-quiet" aria-pressed={hint} onClick={() => setHint(!hint)}>
          {hint ? "收起提示" : "在纸带上标出这一格"}
        </button>
      </> : <dl className="cd-result">
        <div><dt>明文</dt><dd>{ribbonMessage}</dd></div>
        <div><dt>密文</dt><dd>{ciphertext}</dd></div>
      </dl>}
    </div>
  </div>;
}

function squareNavigation(event: KeyboardEvent<HTMLTableElement>) {
  if (!(event.target instanceof HTMLButtonElement)) return;
  const buttons = Array.from(event.currentTarget.querySelectorAll("button"));
  const index = buttons.indexOf(event.target);
  const rowStart = index - index % 5;
  const moves: Record<string, number> = {
    ArrowLeft: Math.max(rowStart, index - 1),
    ArrowRight: Math.min(rowStart + 4, index + 1),
    ArrowUp: Math.max(index % 5, index - 5),
    ArrowDown: Math.min(20 + index % 5, index + 5),
    Home: rowStart,
    End: rowStart + 4,
  };
  const dest = moves[event.key];
  if (dest === undefined) return;
  event.preventDefault();
  buttons[dest]?.focus();
}

function notation({ column, row }: Lookup) {
  const total = column + row;
  return `${column} + ${row}${total >= 26 ? " − 26" : ""} = ${total % 26} → ${alphabet[total % 26]}`;
}

export function VigenereDesk() {
  const [square, setSquare] = useState(() => newSquare(keywords[0]));
  const [preview, setPreview] = useState<Lookup | null>(null);
  const [hint, setHint] = useState(false);
  const { keyword, filled, cursor, last, miss } = square;
  const trace = vigenereTrace(squareMessage, keyword);
  const active = trace[cursor];
  const count = filled.filter(Boolean).length;
  const done = count === trace.length;
  const rows = squareWindow(active.row);
  const columns = squareWindow(active.column);
  const guide = hint || done ? active : preview || miss;
  const sum = active.sum;
  const correction = miss && (miss.row === active.row ? "行找对了，请沿这一行找到 " + active.letter + " 列。" :
    miss.column === active.column ? "列找对了，请沿这一列找到 " + active.key + " 行。" :
    "看上方的 " + active.letter + " 列和左侧的 " + active.key + " 行。");

  return <div className="hands-grid">
    <figure className="hands-board cd-vigenere">
      <div className="cd-tools">
        <div className="cd-switch" role="group" aria-label="选择密钥">
          <span>密钥</span>
          {keywords.map(key => <button type="button" key={key} aria-pressed={keyword === key}
            onClick={() => {
              if (key !== keyword) setSquare(newSquare(key));
              setPreview(null);
              setHint(false);
            }}>{key}</button>)}
        </div>
        <span>{count} / {trace.length}</span>
      </div>
      <table className="cd-ledger" aria-label="按列对齐的明文、密钥和密文">
        <tbody>
          {["明文", "密钥", "密文"].map((label, line) => <tr key={label}>
            <th scope="row">{label}</th>
            {trace.map((item, i) => <td key={i} data-current={i === cursor}>
              {line === 0 ? item.letter : line === 1 ? item.key :
                <button type="button" aria-label={`第 ${i + 1} 字，${filled[i] ? "密文 " + item.output : "待查"}`}
                  aria-pressed={i === cursor} disabled={filled[i] && !done} onClick={() => {
                    setSquare({ ...square, cursor: i, miss: null, last: null });
                    setHint(false);
                    setPreview(null);
                  }}>{filled[i] ? item.output : i === cursor ? "?" : "·"}</button>}
            </td>)}
          </tr>)}
        </tbody>
      </table>
      <div className="cd-target">
        <span>明文 <b>{active.letter}</b> 列 ↓</span>
        <span>密钥 <b>{active.key}</b> 行 →</span>
      </div>
      <table className="cd-lookup" aria-label="维吉尼亚方阵局部，方向键移动，回车选格"
        onKeyDown={squareNavigation} onPointerLeave={() => setPreview(null)}>
        <thead><tr>
          <td aria-hidden="true">+</td>
          {columns.map(c => <th scope="col" key={c} data-current={c === guide?.column}>{alphabet[c]}<small>{c}</small></th>)}
        </tr></thead>
        <tbody>
          {rows.map((r, y) => <tr key={y}>
            <th scope="row" data-current={r === guide?.row}>{alphabet[r]}<small>{r}</small></th>
            {columns.map((c, x) => <td key={x} data-line={guide?.row === r || guide?.column === c}>
              <button type="button" disabled={done} tabIndex={!x && !y ? 0 : -1}
                aria-label={`${alphabet[r]} 行 ${alphabet[c]} 列，${alphabet[(r + c) % 26]}`}
                data-miss={r === miss?.row && c === miss.column}
                data-hit={(done || hint) && r === active.row && c === active.column}
                onPointerEnter={event => { if (event.pointerType === "mouse") setPreview({ row: r, column: c }); }}
                onFocus={() => setPreview({ row: r, column: c })} onBlur={() => setPreview(null)}
                onClick={() => {
                  setSquare(value => lookup(value, { row: r, column: c }));
                  setPreview(null);
                  setHint(false);
                }}>
                {alphabet[(r + c) % 26]}
              </button>
            </td>)}
          </tr>)}
        </tbody>
      </table>
      <figcaption role="status" aria-atomic="true" className="hands-feedback" data-miss={!!miss}>
        {done ? "六个交点都找到了。点上方任一密文字母，回看它的算式。" :
          miss ? `你选了 ${alphabet[miss.row]} 行 ${alphabet[miss.column]} 列。${correction}` :
          last !== null ? `上一个交点 ${trace[last].letter} + ${trace[last].key} → ${trace[last].output}。接下来找 ${active.key} 行 ${active.letter} 列。` :
          <>这里只显示方阵中的 5 行 5 列。<span className="cd-keyboard">也可以用方向键选格，按回车写入。</span></>}
      </figcaption>
    </figure>
    <div className="hands-notes">
      <h3>{done ? "六次查表，一串密文" : `把 ${active.letter} 向后移 ${active.row} 位`}</h3>
      <p>把 {keyword} 重复写在明文下面。从 A = 0 编到 Z = 25，方阵每往下一行，字母就多移一位。{active.key} 的编号是 {active.row}，所以查 {active.key} 行。</p>
      <div className="hands-formula cd-calculation">
        <span>密文编号 = (明文编号 + 密钥编号) mod 26</span>
        <b>{done || hint ? notation(active) : `(${active.column} + ${active.row}) mod 26 = ?`}</b>
      </div>
      <p>{sum >= 26 ? `两数相加是 ${sum}，超过 25。减去 26，从 A 重新数。` :
        `两数相加是 ${sum}，还在 0 到 25 之间，余数就是它本身。`}</p>
      {done ? <dl className="cd-result">
        <div><dt>密文</dt><dd>{trace.map(item => item.output).join("")}</dd></div>
      </dl> : <>
        <button type="button" className="hands-quiet" aria-pressed={hint} onClick={() => setHint(!hint)}>{hint ? "收起提示" : "标出行列交点"}</button>
        {last !== null && <p className="cd-last">上一步　{notation(trace[last])}</p>}
      </>}
    </div>
  </div>;
}

const contacts = Array.from(rotorLetters);
const size = contacts.length;
const angle = 360 / size;

function point(index: number, radius: number) {
  const radians = index * 2 * Math.PI / size;
  return { x: 200 + Math.sin(radians) * radius, y: 200 - Math.cos(radians) * radius };
}

function keyPosition(index: number, radius: number) {
  const { x, y } = point(index, radius);
  return { left: x / 4 + "%", top: y / 4 + "%" };
}

function spoke(i: number, r1: number, r2: number) {
  const { x, y } = point(i, r1);
  const end = point(i, r2);
  return `M${x} ${y}L${end.x} ${end.y}`;
}

// The outer and inner letter keys stay fixed. Only the pins and wires turn.
const routes = wiring.map((output, input) => {
  const sweep = (output - input + size * 1.5) % size - size / 2;
  const arc = Array.from({ length: 24 }, (_, i) => {
    const t = (i + 1) / 24;
    const { x, y } = point(input + sweep * t, 120 - 13 * t);
    return `L${x} ${y}`;
  });
  const end = point(output, 92);
  return spoke(input, 135, 120) + arc.join("") + `L${end.x} ${end.y}`;
});

export function RotorDesk() {
  const [state, send] = useReducer(runMachine, firstMachine);
  const { history, lit, signal, miss } = state;
  const turns = history.length;
  const offset = turns % size;
  const rotation = turns * angle;
  const done = turns === size;
  const recorded = signal && lit ? [...history, signal] : history;
  const focus = signal ?? history[turns - 1];
  const pick = signal && !lit;
  const wrongPin = miss === null ? null : (rotorLetters.indexOf(miss) - offset + size) % size;
  const feedback = done ? "六次接通后，转子正好回到出发的位置。" :
    !signal ? turns ? `转子已转 ${turns} 格。再按 ${history[turns - 1].letter}，或换一个外圈字母。` : "先按外圈的一个字母，例如 A。" :
    lit ? `${signal.letter} 接通 ${signal.result}。点中央的 ↻，让转子顺时针转一格。` :
    miss ? `你点的 ${miss} 对着 ${wrongPin} 号出口。沿红线找到 ${signal.exit} 号出口，再往内看。` :
    `入口 ${signal.entry} 接到出口 ${signal.exit}。点一下这个出口正对的内圈字母。`;

  return <div className="hands-grid">
    <figure className="hands-board cd-machine">
      <div className="cd-dial" data-phase={done ? "done" : lit ? "turn" : signal ? "output" : "input"}>
        <svg viewBox="0 0 400 400" role="img" aria-label={`转子已转 ${turns} 格。${feedback}`}>
          <circle cx="200" cy="200" r="198" fill="#fbf4e3" stroke="#927a54" strokeWidth="1.4" />
          <circle cx="200" cy="200" r="194" fill="none" stroke="#bba47c" />
          {Array.from({ length: 60 }, (_, i) =>
            <path key={i} d={spoke(i / 10, 194, i % 5 ? 191 : 187)} stroke="#9d825a" />)}
          {contacts.map((letter, i) => <path key={letter} d={spoke(i + .5, 164, 174)} stroke="#9e855f" strokeWidth="2" />)}
          <g className="cd-spindle" style={{ transform: `rotate(${rotation}deg)` }}>
            <circle cx="200" cy="200" r="150" fill="#e7efe6" stroke="var(--accent)" strokeWidth="1.5" />
            <circle cx="200" cy="200" r="113.5" fill="none" stroke="#cedecd" strokeWidth="18" />
            {routes.map((d, i) => <g key={i} fill="none">
              <path d={d} stroke="#e7efe6" strokeWidth="6" />
              <path d={d} stroke="#729280" strokeWidth="2" />
            </g>)}
            {signal && <path key={signal.input} d={routes[signal.entry]} className="cd-signal" pathLength="1" />}
            {contacts.map((letter, i) => <g key={letter}>
              {[135, 92].map((radius, j) => {
                const { x, y } = point(i, radius);
                const on = i === (j ? signal?.exit : signal?.entry);
                return <g key={radius}>
                  <circle cx={x} cy={y} r="12" stroke={on ? "var(--rust)" : "#537561"} fill={on ? "var(--rust)" : "#fffef9"} />
                  <text x={x} y={y} fill={on ? "white" : "var(--accent)"}
                    style={{ transformOrigin: `${x}px ${y}px`, transform: `rotate(${-rotation}deg)` }}>{i}</text>
                </g>;
              })}
            </g>)}
          </g>
          <circle cx="200" cy="200" r="78" fill="#fffaf0" stroke="#ac956f" />
          {signal && <path d={spoke(signal.input, 166, 147)} className="cd-lead" />}
          {signal && lit && <path d={spoke(signal.output, 80, 62)} className="cd-lead" />}
        </svg>
        {contacts.map((letter, i) => <button key={letter} className="cd-in" type="button"
          style={keyPosition(i, 171)} aria-label={`输入 ${letter}`} aria-pressed={signal?.letter === letter}
          disabled={lit || done} onClick={() => send({ type: "input", letter })}>{letter}</button>)}
        {contacts.map((letter, i) => <button key={letter} className="cd-out" type="button"
          style={keyPosition(i, 58)} aria-label={`输出 ${letter}`} data-error={letter === miss}
          aria-pressed={lit && signal?.output === i} disabled={!pick}
          onClick={() => send({ type: "output", letter })}>{letter}</button>)}
        <button type="button" className="cd-knob" disabled={!lit} aria-label="顺时针转动一格"
          onClick={() => send({ type: "advance" })}>↻</button>
      </div>
      <figcaption className="hands-feedback" role="status" aria-atomic="true" data-miss={miss !== null}>
        {feedback}
      </figcaption>
    </figure>
    <div className="hands-notes">
      <h3>{done ? "六格正好一圈" : lit ? "拨动中间的旋钮" : signal ? "哪一个字母会亮？" : "从外圈选一个字母"}</h3>
      <p>把 A 到 F 编为 0 到 5。转子每转一格，数字跟着转，字母留在原位。入口要减去已转格数，出口要加回来。</p>
      <table className="cd-ledger cd-wiring" aria-label="固定接线，入口和同列的出口相连">
        <tbody>
          {["入口", "出口"].map((label, row) => <tr key={label}>
            <th scope="row">{label}</th>
            {wiring.map((exit, i) => <td key={i} data-current={i === signal?.entry}>{row ? exit : i}</td>)}
          </tr>)}
        </tbody>
      </table>
      <div className="hands-formula cd-calculation cd-contact">
        <span>{signal ? `已转 ${offset} 格，输入 ${signal.letter}` :
          focus ? `上次接通时已转 ${focus.turn} 格，输入 ${focus.letter}` : "编号逢 6 回到 0，负数加 6"}</span>
        {focus ? <>
          <b>入口　{focus.input} − {focus.turn}{focus.input < focus.turn && " + 6"} = {focus.entry}</b>
          <b>内圈　{focus.exit} + {focus.turn}{focus.exit + focus.turn >= size && " − 6"} = {pick ? "?" : `${focus.output} → ${focus.result}`}</b>
        </> : <>
          <b>入口 = (输入编号 − 格数) mod 6</b>
          <b>输出编号 = (出口 + 格数) mod 6</b>
        </>}
      </div>
      <table className="cd-ledger cd-record" aria-label="六个位置的输入与输出记录">
        <tbody>
          {["格数", "输入", "输出"].map((label, row) => <tr key={label}>
            <th scope="row">{label}</th>
            {contacts.map((letter, i) => <td key={letter} data-current={i === turns}>
              {!row ? i : row === 1 ? recorded[i]?.letter ?? (i === turns ? signal?.letter : null) ?? "·" :
                recorded[i]?.result ?? (i === turns && signal ? "?" : "·")}
            </td>)}
          </tr>)}
        </tbody>
      </table>
      {done && <p className="cd-final">密文　<strong>{history.map(item => item.result).join("")}</strong></p>}
    </div>
  </div>;
}
