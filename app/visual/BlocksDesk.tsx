"use client";

import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { aesExample, hex, shaExample } from "./block-math";
import { circuit, nibble, right, ringPosition, rowCells, shiftedBlock, sigmaSheet, stops, wrap, type Switch } from "./blocks-desk-math";
import "./blocks-desk.css";

function freshSwitches(): Switch[] {
  return Array<Switch>(8).fill(null);
}

export function XorDesk() {
  const [letter, setLetter] = useState("A");
  const [key, setKey] = useState(0xad);
  const [switches, setSwitches] = useState(freshSwitches);
  const [focus, setFocus] = useState<number | null>(null);
  const message = letter.charCodeAt(0);
  const { columns, correct, bits, byte } = circuit(message, key, switches);
  const current = columns[focus ?? 7];
  const complete = correct === 8;
  function setOutput(index: number, value: Switch) {
    setSwitches(previous => previous.map((s, i) => i === index ? value : s));
    setFocus(index);
  }
  function another() {
    setLetter(String.fromCharCode(message === 90 ? 65 : message + 1));
    setKey(crypto.getRandomValues(new Uint8Array(1))[0]);
    setSwitches(freshSwitches());
    setFocus(null);
  }
  return <div className="hands-grid bd-desk">
    <figure className="hands-board bd-circuit">
      <div className="bd-line">
        <span>明文　<b>{letter}</b>　<code>{hex(message)}<sub>16</sub></code></span>
        <span>示例密钥　<code>{hex(key)}<sub>16</sub></code></span>
      </div>
      <div className="bd-cables" role="group" aria-label="八列异或电路">
        <div className="bd-channel bd-legends" aria-hidden="true">
          <span>明文</span><span>密钥</span><span>异或</span><span>输出</span>
        </div>
        {columns.map(({ x, y, value, valid }, i) => <div key={i} className="bd-channel" role="group"
          aria-label={`第 ${i + 1} 列，${x} 异或 ${y}`} data-selected={focus === i} data-valid={valid}>
          <svg className="bd-wire" viewBox="0 0 60 162" preserveAspectRatio="none" aria-hidden="true">
            <path d="M30 23 H8 V87 Q8 100 30 114 M30 69 V114" />
            <path className="bd-contact" d="M30 114 V162" />
          </svg>
          <span className="bd-input" data-bit={x}>{x}</span>
          <span className="bd-input" data-bit={y}>{y}</span>
          <span className="bd-gate" aria-hidden="true"><i /></span>
          <div className="bd-switch">
            {([0, 1] as const).map(option => <button type="button" key={option} aria-pressed={value === option}
              aria-label={`第 ${i + 1} 列输出 ${option}`} onClick={() => setOutput(i, option)}>{option}</button>)}
          </div>
        </div>)}
      </div>
      <figcaption className="bd-cipher">
        <span>{complete ? "密文" : "当前输出"}</span>
        <code>{bits.slice(0, 4)} {bits.slice(4)}</code>
        <span>{correct} / 8 正确</span>
      </figcaption>
    </figure>
    <div className="hands-notes">
      <h3>两个比特相加，除以 2 取余</h3>
      <p>看同一列的两个数。相同就拨到 0，不同就拨到 1。每一列独立计算，不向相邻的位进位。</p>
      <div className="hands-formula bd-equation">
        {current.x} ⊕ {current.y} = ({current.x} + {current.y}) mod 2 = {current.x ^ current.y}
      </div>
      <p className="hands-feedback" role="status" data-ok={current.valid}>
        {complete && byte !== null ? <>八列都接对了。把结果每四位读成一个十六进制数，得到密文字节 <code>{hex(byte)}</code>。</> :
          focus !== null ? <>第 {focus + 1} 列{current.valid ? "接对了" : "还要调整"}。{current.x} + {current.y} = {current.x + current.y}，除以 2 余 {current.x ^ current.y}。{!current.valid && `请拨到 ${current.x ^ current.y}。`}</> :
          <>先试最右一列。把 {current.x} 和 {current.y} 相加，再选下面的开关。</>}
      </p>
      <p className="bd-aside">一次一密要用与明文等长、独立均匀随机的密钥。双方秘密共享，每条消息换一把。这里把示例密钥摊开，方便逐位计算。</p>
      {complete && <button type="button" className="hands-action" onClick={another}>换一个字母和密钥</button>}
    </div>
  </div>;
}

const rounds = aesExample().rounds;
type Slide = { row: number; turns: number; original: number; direction: number };
type TrackProps = {
  block: number[]; turns: number; row: number; selected: boolean;
  original: number; direction: number; change: (s: Slide) => void;
};

function ByteTrack({ block, turns, row, selected, original, direction, change }: TrackProps) {
  const pointer = useRef<{ id: number; x: number; start: number; cell: number; original: number } | null>(null);
  const snapped = Math.round(turns);
  const shift = wrap(snapped, 4);
  const cells = rowCells(block, row, snapped);
  const from = selected ? original : 0;
  function nudge(delta: number) {
    change({ row, turns: snapped + delta, original: from, direction: delta });
  }
  function start(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const cell = rect.width / 4;
    const column = Math.min(3, Math.max(0, Math.floor((e.clientX - rect.left) / cell)));
    const source = cells[column].source;
    pointer.current = { id: e.pointerId, x: e.clientX, cell, start: snapped, original: source };
    change({ row, turns: snapped, original: source, direction: 0 });
  }
  function slide(e: PointerEvent<HTMLDivElement>, end = false) {
    const p = pointer.current;
    if (p?.id !== e.pointerId) return;
    const value = p.start + (p.x - e.clientX) / p.cell;
    change({ row, turns: end ? Math.round(value) : value, original: p.original, direction: 0 });
    if (end) pointer.current = null;
  }
  function cancel(e: PointerEvent<HTMLDivElement>) {
    const p = pointer.current;
    if (p?.id !== e.pointerId) return;
    change({ row, turns: p.start, original: p.original, direction: 0 });
    pointer.current = null;
  }
  function keyboard(e: KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    if (e.key === "Home" || e.key === "End") {
      change({ row, turns: e.key === "Home" ? 0 : 3, original: from, direction: 0 });
    } else nudge(e.key === "ArrowLeft" || e.key === "ArrowUp" ? 1 : -1);
  }
  return <div className="bd-track" data-done={shift === row} data-row={row} data-selected={selected}>
    <span className="bd-index">{row}</span>
    <button type="button" aria-label={`第 ${row} 行左移一格`} onClick={() => nudge(1)}>←</button>
    <div className="bd-track-window" tabIndex={0} role="slider" aria-label={`第 ${row} 行循环移位`}
      aria-valuemin={0} aria-valuemax={3} aria-valuenow={shift} aria-valuetext={`左移 ${shift} 格，目标 ${row} 格`}
      onPointerDown={start} onPointerMove={slide} onPointerUp={e => slide(e, true)}
      onLostPointerCapture={cancel} onPointerCancel={cancel} onKeyDown={keyboard}>
      <div className="bd-reel" key={snapped} data-motion={selected ? direction : 0}
        style={{ "--bd-offset": (snapped - turns) * 25 + "%" } as CSSProperties}>
        {[cells[3], ...cells, cells[0]].map(({ byte, source }, k) =>
          <span key={k} data-target={selected && original === source} aria-hidden={k === 0 || k === 5}>
            <small>{source}</small>{hex(byte)}
          </span>)}
      </div>
    </div>
    <button type="button" aria-label={`第 ${row} 行右移一格`} onClick={() => nudge(-1)}>→</button>
    <span className="bd-count">{shift}{shift === row && <i aria-hidden="true">✓</i>}</span>
  </div>;
}

export function AesDesk() {
  const [round, setRound] = useState(0);
  const [turns, setTurns] = useState([0, 0, 0, 0]);
  const [focus, setFocus] = useState({ row: 1, original: 0, direction: 0 });
  const { row, original, direction } = focus;
  const block = rounds[round].sub;
  const amount = wrap(Math.round(turns[row]), 4);
  const column = wrap(original - amount, 4);
  const remaining = wrap(row - amount, 4);
  const placed = shiftedBlock(block, turns);
  const count = turns.filter((n, r) => wrap(Math.round(n), 4) === r).length;
  const complete = count === 4 && turns.every(Number.isInteger);
  function move(change: Slide) {
    setFocus({ row: change.row, original: change.original, direction: change.direction });
    setTurns(before => before.map((n, r) => r === change.row ? change.turns : n));
  }
  function another() {
    setRound((round + 1) % rounds.length);
    setFocus({ row: 1, original: 0, direction: 0 });
    setTurns([0, 0, 0, 0]);
  }
  return <div className="hands-grid bd-desk">
    <figure className="hands-board bd-matrix">
      <div className="bd-line"><span>第 {round + 1} 轮 · 字节代换后</span><span>{count} / 4 行就位</span></div>
      <div className="bd-track bd-head" aria-hidden="true">
        <span>行</span><span /><div>{[0, 1, 2, 3].map(n => <span key={n}>列 {n}</span>)}</div><span /><span>已移</span>
      </div>
      {turns.map((n, r) => <ByteTrack key={r} row={r} turns={n} block={block} selected={row === r}
        original={original} direction={direction} change={move} />)}
      <figcaption>拖字节或点箭头。左上角是原列号。</figcaption>
    </figure>
    <div className="hands-notes">
      <h3>走出最左边，就从右边回来</h3>
      <p>AES 的行号从 0 开始。第 <i>r</i> 行循环左移 <i>r</i> 格，列号减去移位数。只有四列，所以列号每隔 4 格重复。</p>
      <div className="hands-formula bd-equation">
        <span>新列号 = (原列号 − 左移格数) mod 4</span>
        <span>({original} − {amount}) mod 4 = {column}</span>
      </div>
      <p className="hands-feedback" role="status">
        {complete ? <>四行都就位了。现在第 0 列从上到下是 <code>{placed.slice(0, 4).map(b => hex(b)).join(" ")}</code>，四个字节分别来自原来的四列。</> :
          <>第 {row} 行的 <code>{hex(block[original * 4 + row])}</code> 现在位于第 {column} 列。{remaining === 0 ?
            "这一行已经就位。" : `再向左移 ${remaining} 格${remaining === 3 ? "，或向右移 1 格" : ""}。`}</>}
      </p>
      <p className="bd-aside">每格都是一个十六进制字节。行移位只改变位置，字节的值保持不变。</p>
      {complete && <button type="button" className="hands-action" onClick={another}>用第 {(round + 1) % rounds.length + 1} 轮再试</button>}
    </div>
  </div>;
}

const trace = shaExample("abc");
const ticks = Array.from({ length: 32 }, (_, i) => i);
const isStop = (value: number) => stops.some(n => n === value);
function point(index: number, radius: number) {
  const angle = index * Math.PI / 16;
  return {
    x: +((Math.sin(angle) * radius).toFixed(3)),
    y: +((-Math.cos(angle) * radius).toFixed(3)),
  };
}

type WheelProps = { value: number; n: number; saved: number[]; turn: (n: number, record: boolean) => void };

function BitWheel({ value, n, saved, turn }: WheelProps) {
  const pointer = useRef<{ id: number; index: number; start: number; moved: boolean } | null>(null);
  const binary = value.toString(2).padStart(32, "0");
  function position(e: PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width / 2;
    const y = e.clientY - rect.top - rect.height / 2;
    return Math.hypot(x, y) < rect.width * .19 ? null : ringPosition(x, y);
  }
  function start(e: PointerEvent<SVGSVGElement>) {
    if (!e.isPrimary || e.button !== 0) return;
    const index = position(e);
    if (index === null) return;
    pointer.current = { id: e.pointerId, index, start: n, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function spin(e: PointerEvent<SVGSVGElement>, end = false) {
    const p = pointer.current;
    if (!p || p.id !== e.pointerId) return;
    const at = position(e);
    if (at !== null && at !== p.index) p.moved = true;
    if (at !== null && (p.moved || end)) {
      turn(p.moved ? wrap(p.start + at - p.index, 32) : at, end);
    } else if (end) turn(n, true);
    if (end) pointer.current = null;
  }
  function cancel(e: PointerEvent<SVGSVGElement>) {
    if (pointer.current?.id !== e.pointerId) return;
    turn(pointer.current.start, false);
    pointer.current = null;
  }
  function keys(e: KeyboardEvent<SVGSVGElement>) {
    if (!["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    turn(e.key === "Home" ? 0 : e.key === "End" ? 31 : wrap(n + (e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : -1), 32), true);
  }
  return <svg className="bd-wheel" viewBox="-210 -210 420 420" tabIndex={0} role="slider"
    aria-label="循环右移位数" aria-valuemin={0} aria-valuemax={31} aria-valuenow={n}
    aria-valuetext={`右移 ${n} 位，结果 ${hex(right(value, n), 8)}`}
    onPointerDown={start} onPointerMove={spin} onPointerUp={e => spin(e, true)}
    onLostPointerCapture={cancel} onPointerCancel={cancel} onKeyDown={keys}>
    <circle r="166" fill="none" stroke="var(--bd-guide)" />
    <circle r="117" fill="none" stroke="var(--bd-guide)" />
    {ticks.map(position => {
      const source = wrap(position - n, 32);
      const bit = binary[source];
      const start = point(position - .5, 117), end = point(position - .5, 166);
      const digit = point(position, 141), label = point(position, 188);
      return <g key={position}>
        <path d={`M${start.x} ${start.y}L${end.x} ${end.y}`} stroke="var(--bd-guide)" />
        <circle cx={digit.x} cy={digit.y} r="12.5" fill={source === 0 ? "var(--rust)" : bit === "1" ? "var(--accent)" : "transparent"} />
        <text {...digit} fill={source === 0 || bit === "1" ? "#fffef9" : "var(--muted)"}>{bit}</text>
        {isStop(position) ? <g className="bd-stop" data-mark={position} data-saved={saved.includes(position)}>
          <circle cx={label.x} cy={label.y} r="18.5" />
          <text {...label}>{position}</text>
        </g> : position % 8 === 0 && <text {...label} className="bd-tick">{position}</text>}
      </g>;
    })}
    <path d="M-47 -92 A103 103 0 0 1 47 -92 L37 -92 M47 -92 L42 -102" fill="none" stroke="var(--rust)" strokeWidth="2.3"/>
    <text x="0" y="-51" className="bd-rotor-label">循环右移</text>
    <text x="0" y="0" className="bd-rotor-count">{n}<tspan dx="6">位</tspan></text>
    <text x="0" y="54" className="bd-rotor-value">{hex(right(value, n), 8)}</text>
  </svg>;
}

export function HashDesk() {
  const [round, setRound] = useState(0);
  const [shift, setShift] = useState(0);
  const [saved, setSaved] = useState<number[]>([]);
  const [merged, setMerged] = useState(false);
  const [column, setColumn] = useState(0);
  const input = trace.rounds[round].input[0];
  const { terms, sum } = sigmaSheet(input, saved);
  const recorded = saved.includes(shift);
  const next = stops.find(n => !saved.includes(n));
  const distance = next === undefined ? 0 : wrap(next - shift, 32);
  function turn(n: number, record: boolean) {
    setShift(n);
    if (record && isStop(n)) setSaved(prev => prev.includes(n) ? prev : [...prev, n]);
  }
  function another() {
    setRound((round + 1) % 64);
    setShift(0);
    setSaved([]);
    setColumn(0);
    setMerged(false);
  }
  return <div className="hands-grid bd-desk">
    <figure className="hands-board bd-rotor">
      <BitWheel value={input} n={shift} saved={saved} turn={turn} />
      <div className="bd-steppers">
        <button type="button" aria-label="逆时针转一格" onClick={() => turn(wrap(shift - 1, 32), true)}>← 一格</button>
        <span aria-live="polite">{saved.length} / 3 已记录</span>
        <button type="button" aria-label="顺时针转一格" onClick={() => turn(wrap(shift + 1, 32), true)}>一格 →</button>
      </div>
      <figcaption>
        拖圆环或点刻度。红点标记原来的第 0 位。
        <span className="bd-bit-index">末位的新下标 = (31 + {shift}) mod 32 = {wrap(31 + shift, 32)}</span>
      </figcaption>
    </figure>
    <div className="hands-notes">
      <h3>右端移出的位，接回左端</h3>
      <p>取 SHA-256 处理「abc」时第 {round + 1} 轮的输入 <code>a = {hex(input, 8)}</code>。从顶端顺时针读这 32 位。让红点分别停在 2、13、22，三行按位异或就得到 Σ₀(a)。</p>
      <div className="bd-readouts">
        {terms.map((value, j) => <div key={j} data-current={shift === stops[j]}>
          <span>右移 {stops[j]} 位</span>
          <code>{Array.from(value === null ? "········" : hex(value, 8), (digit, i) =>
            <span key={i} data-selected={merged && column === i}>{digit}</span>)}</code>
        </div>)}
        {merged && sum !== null && <div className="bd-result">
          <span>Σ₀(a)</span>
          <code>{Array.from(hex(sum, 8), (digit, i) =>
            <button type="button" key={i} aria-label={`查看第 ${i + 1} 组四位的异或`}
              aria-pressed={column === i} onClick={() => setColumn(i)}>{digit}</button>)}</code>
        </div>}
      </div>
      {merged && sum !== null ? <>
        <p className="hands-feedback" role="status">点选结果中的数字，查看这一列的四个比特如何逐位异或。</p>
        <div className="hands-formula bd-nibbles" aria-live="polite">
          {terms.map(t => nibble(t!, column)).join(" ⊕ ")} = {nibble(sum, column)}
        </div>
        <button className="hands-quiet" type="button" onClick={another}>换下一轮的输入</button>
      </> : <>
        <p className="hands-feedback" role="status">{next === undefined ?
          "三份都已记录。把同一位置的三个比特相加，取除以 2 的余数。" :
          isStop(shift) && !recorded ? <>松手，记下右移 {shift} 位的结果。</> :
          <>{recorded && <>已记下右移 {shift} 位的结果。</>}再{distance > 16 ? "逆" : "顺"}时针转 {Math.min(distance, 32 - distance)} 格，红点就到刻度 {next}。</>}</p>
        <button type="button" className="hands-action" disabled={sum === null} onClick={() => setMerged(true)}>把三行逐位异或</button>
      </>}
    </div>
  </div>;
}
