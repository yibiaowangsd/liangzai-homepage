"use client";

import { useRef, useState, type PointerEvent } from "react";
import {
  checkMessage, chord, cubic, hexBytes, letters, mod, onGrid, shiftLetter,
  signMessage, turnDelta, type Point,
} from "./lesson-math";
import "./hands-on.css";

const tasks = [
  { word: "ZEBRA", move: 3 }, { word: "APPLE", move: -2 },
  { word: "YOUTH", move: 29 }, { word: "HELLO", move: 7 },
  { word: "CLOUD", move: -30 },
];
const polar = (n: number, r: number) => {
  const a = Math.PI * n / 13;
  return [Math.sin(a) * r, -Math.cos(a) * r].map(v => +v.toFixed(4));
};
const signed = (n: number) => (n >= 0 ? "+ " : "− ") + Math.abs(n);
const paren = (n: number) => n < 0 ? "(" + n + ")" : String(n);

function position(event: PointerEvent<SVGSVGElement>) {
  const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(event.currentTarget.getScreenCTM()!.inverse());
  return { x: point.x, y: point.y };
}

export function CaesarDesk() {
  const [index, setIndex] = useState(0);
  const [shift, setShift] = useState(0);
  const [held, hold] = useState(false);
  const [hint, setHint] = useState(false);
  const previous = useRef(0);
  const { word, move } = tasks[index];
  const input = word[0];
  const { start, sum, end, output } = shiftLetter(input, shift);
  const turns = Math.floor(sum / 26);
  const goal = shiftLetter(input, move);
  const solved = goal.end === end;
  const remaining = turnDelta(end, goal.end);
  const circle = Math.abs(shift) % 26;
  const [u, v] = polar(end, 104);

  function moveHand(e: PointerEvent<SVGSVGElement>) {
    const { x, y } = position(e);
    if (Math.hypot(x, y) < 69) return;
    const mark = mod(Math.round(Math.atan2(x, -y) * 13 / Math.PI), 26);
    if (e.type === "pointerdown") {
      if (!e.isPrimary || e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      hold(true);
      setShift(value => value + turnDelta(end, mark));
    } else {
      const delta = turnDelta(previous.current, mark);
      setShift(value => value + delta);
    }
    previous.current = mark;
  }

  function changeTask() {
    setIndex((index + 1) % tasks.length);
    setShift(0);
    setHint(false);
  }

  return <div className="hands-grid hand-caesar">
    <figure className="hands-board">
      <svg className="hand-wheel" viewBox="-211 -211 422 422" role="group" data-held={held}
        aria-label={"字盘从 " + input + " 出发，当前 " + output + "。可用盘下按钮移动。"}
        onPointerDown={moveHand} onPointerMove={e => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) moveHand(e);
        }} onLostPointerCapture={() => hold(false)}>
        <circle r="205" fill="#f4efdf" stroke="#9d9a82" strokeWidth="1.4" />
        <circle r="199" stroke="#cec2a5" fill="none" />
        <circle r="154" fill="#fdfbf3" stroke="#c9c2ad" />
        <circle r="119" fill="var(--sheet)" stroke="#c9c2ad" />
        <circle r="103" fill="none" stroke="#b8beab" strokeDasharray="1 6" />
        {Array.from(letters, (letter, i) => {
          const [x,y] = polar(i,176);
          const [a,b] = polar(i,135);
          const color = i === start ? "var(--accent)" : i === end ? "var(--rust)" : undefined;
          return <g key={letter} data-letter={letter}>
            <path d="M0 -198V-155" stroke="#c5bda9" transform={"rotate(" + (i - .5) * 360 / 26 + ")"} />
            {color && <circle cx={x} cy={y} r="20" fill={color} />}
            <text x={x} y={y} fontSize="24" fill={color ? "white" : "var(--ink)"}>{letter}</text>
            <text x={a} y={b} fontSize="16" fill={color || "var(--muted)"}>{i}</text>
          </g>;
        })}
        <g transform={"rotate(" + (start * 360 / 26) + ")"}>
          <circle r="104" fill="none" stroke="var(--rust)" strokeWidth="4" pathLength="26"
            transform={"scale(" + (shift < 0 ? -1 : 1) + " 1) rotate(-90)"} strokeDasharray={circle + " 26"} />
          <circle cy="-104" r="5" fill="var(--accent)" />
        </g>
        <path d="M-10 -101L0 -121 10 -101Z" fill="var(--rust)" transform={"rotate(" + end * 360 / 26 + ")"} />
        <circle cx={u} cy={v} r="10" fill="var(--rust)" stroke="var(--sheet)" strokeWidth="2" />
        <circle cx={u} cy={v} r="3.2" fill="white" />
        <text y="-31" fontSize="15" fill="var(--muted)">目标　{input} {signed(move)}</text>
        <text y="7" fontSize="37" fill="var(--accent)">{input} → {output}</text>
        <text y="44" fontSize="17" fill="var(--rust)">{start} {signed(shift)} ≡ {end}</text>
      </svg>
      <div className="hand-nudge">
        {[-26,-1,1,26].map(n => <button key={n} onClick={() => setShift(shift + n)}
          aria-label={(n > 0 ? "顺" : "逆") + "时针移" + Math.abs(n) + "格"}>{signed(n)} 格</button>)}
      </div>
    </figure>
    <div className="hands-notes">
      <h3>从 {input} {move > 0 ? "顺" : "逆"}时针走 {Math.abs(move)} 格</h3>
      <p>外圈是字母，内圈是编号。A 从 0 开始，{input === "A" ? "Z 对应 25" : input + " 对应 " + start}。试试把红点拖到你算出的落点。</p>
      <div className="hands-formula hand-dial-sum">
        <div>{start} {signed(shift)} = {sum}</div>
        <div>{sum} = 26 × {paren(turns)} + <b>{end}</b></div>
        <div>{sum} mod 26 = <b>{end}</b> → {output}</div>
      </div>
      <div className="hand-cipher" aria-label="按当前移位数转换整个单词">
        <span>原文</span>{Array.from(word, (l, i) => <b key={i}>{l}</b>)}
        <span>移位后</span>{Array.from(word, (l, i) => <b key={i}>{shiftLetter(l, shift).output}</b>)}
      </div>
      <p className="hands-feedback" role="status">{solved
        ? shift === move ? "对了，落在 " + output + "。再拨 +26 格，看看同一行密文会不会变。"
          : "落点一样！你和目标相差 " + Math.abs((shift - move) / 26) + " 整圈。相差 26 的倍数，余数就相同。"
        : hint ? "离目标最近的走法是再" + (remaining > 0 ? "顺" : "逆") + "时针走 " + Math.abs(remaining) + " 格。走过一整圈，字母会回到原处。"
          : shift === 0 ? "总数除以 26，余数就是新的编号。总数为负时，也让余数落在 0 到 25 之间。"
          : "现在落在 " + output + "，编号为 " + end + "。试着把移位数调到 " + move + "。"}</p>
      <div className="hand-row">
        {!solved && <button className="hands-quiet" onClick={() => setHint(!hint)}>{hint ? "收起提示" : "给个提示"}</button>}
        <button className={solved ? "hands-action" : "hands-quiet"} onClick={changeTask}>换一道题</button>
      </div>
    </div>
  </div>;
}

const round = (v: number) => Number(v.toFixed(3));
const X = (n: number) => 212 + 144 * n;
const Y = (n: number) => 186 - 78 * n;
const realPath = Array.from({length: 401}, (_, i) => {
  const t = (i - 200) / 200;
  const x = -1.324717957244746 + 3.6 * t * t;
  const y = Math.sign(t) * Math.sqrt(Math.max(0, cubic(x)));
  return round(X(x)) + "," + round(Y(y));
}).join(" ");
const ticks = [-2, -1, 0, 1, 2];

function RealDesk() {
  const [qx, setX] = useState(0);
  const [ratio, move] = useState(1);
  const [mode, drag] = useState<"q" | "r" | null>(null);
  const [help, guide] = useState(false);
  const p: Point = [-1, 1];
  const q: Point = [qx, Math.sqrt(cubic(qx))];
  const { slope, intercept, third: [tx,ty] } = chord(p, q);
  const ry = ratio * ty;
  const correct = ratio === -1;
  const xSteps = [-.5, .25];

  function grab(e: PointerEvent<SVGSVGElement>) {
    const { x, y } = position(e);
    const pick = e.type === "pointerdown" ? Math.abs(x - X(tx)) < Math.abs(x - X(qx)) ? "r" : "q" : mode;
    if (e.type === "pointerdown") {
      if (!e.isPrimary || e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      drag(pick);
    }
    if (pick === "q") {
      const next = Math.round((x - X(0)) * 100 / 144) / 100;
      setX(Math.max(xSteps[0], Math.min(xSteps[1], next)));
    } else if (pick === "r") {
      const altitude = (Y(0) - y) / (78 * ty);
      move(altitude <= -.92 ? -1 : Math.min(1, Math.round(altitude * 100) / 100));
    }
  }

  return <div className="hands-grid hand-real">
    <figure className="hands-board">
      <svg className="hand-plot" viewBox="0 0 536 386" role="group" data-held={!!mode}
        aria-label="实数曲线。拖动 Q 改变割线，沿虚线拖动橙点寻找和。下方也可以用滑块操作。"
        onPointerDown={grab} onPointerMove={e => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) grab(e);
        }} onLostPointerCapture={() => drag(null)}>
        <defs><clipPath id="hand-area"><rect x="16" y="9" width="505" height="350" /></clipPath></defs>
        <g clipPath="url(#hand-area)">
          {ticks.map(n => <path key={n} d={"M16 " + Y(n) + "h505M" + X(n) + " 9v350"} stroke={n ? "#dfe3d8" : "#8a9382"} />)}
          <path d="M212 9l-4 8h8zM521 186l-8 -4v8z" fill="#8a9382" />
          <polyline points={realPath} fill="none" stroke="var(--accent)" strokeWidth="3.2" />
          <path d={"M" + X(-1.23) + " " + Y(intercept - 1.23 * slope) + "L" + X(tx+.18) + " " + Y(ty + .18*slope)}
            stroke="var(--rust)" strokeWidth="2.4" />
          <line x1={X(tx)} x2={X(tx)} y1={Y(ty)} y2={Y(-ty)} stroke="var(--rust)" strokeWidth="2" strokeDasharray="6 5" />
          <line x1={X(tx)} x2={X(tx)} y1={Y(ty)} y2={Y(ry)} stroke="var(--rust)" strokeWidth="2.5" />
        </g>
        <g className="hand-ticks">
          {ticks.filter(n => n >= -1).map(n => <text key={n} x={X(n)} y="374">{n}</text>)}
          {ticks.filter(Boolean).map(n => <text key={n} x="12" y={Y(n)}>{n}</text>)}
          <text x="230" y="16">y</text><text x="520" y="204">x</text>
        </g>
        {([p,q,[tx,ty]] as Point[]).map(([x,y],i) => <g key={i} fill={i === 2 ? "var(--rust)" : "var(--accent)"}>
          <circle cx={X(x)} cy={Y(y)} r={i === 1 ? 11 : 7} stroke="var(--sheet)" strokeWidth="2" />
          <text x={X(x) + (i ? 19 : -18)} y={Y(y) - 17}>{"PQT"[i]}</text>
        </g>)}
        <circle cx={X(qx)} cy={Y(q[1])} r="18" fill="none" stroke="var(--accent)" strokeWidth="1.5" strokeDasharray="3 3" />
        <g fill="var(--rust)">
          <circle cx={X(tx)} cy={Y(ry)} r="18" opacity=".16" />
          <circle cx={X(tx)} cy={Y(ry)} r="11" stroke="var(--sheet)" strokeWidth="2" />
          <path d={"M" + (X(tx)-5) + " " + (Y(ry)+(correct ? 2 : -2)) + (correct ? "l5 -5 5 5" : "l5 5 5 -5")}
            fill="none" stroke="white" strokeWidth="2.6" />
          {correct && <text x={X(tx)+18} y={Y(ry)+20}>R</text>}
        </g>
      </svg>
      <div className="hand-plot-sliders">
        <label>移动 Q<input aria-label="Q 的横坐标" type="range" min="-.5" max=".25" step=".01"
          value={qx} onChange={e => setX(+e.target.value)} /><output>{qx.toFixed(2)}</output></label>
        <label>橙点高度<input aria-label="橙点高度" aria-valuetext={String(round(ry))} type="range" min="-100" max="100"
          value={Math.round(ratio * 100)} onChange={e => move(+e.target.value / 100)} /><output>{ry.toFixed(2)}</output></label>
      </div>
    </figure>
    <div className="hands-notes">
      <h3>{correct ? "这就是 P + Q" : "把 T 翻到横轴另一边"}</h3>
      <p>绿线上的 P 和 Q 决定一条直线。直线还会穿过 T。把橙点沿虚线向下拖，让它再次落在绿线上。</p>
      <div className="hands-formula hand-coordinates">
        <div>y² = x³ − x + 1</div>
        <div>P = (−1, 1)　Q ≈ ({qx}, {round(q[1])})</div>
        <div>T ≈ ({round(tx)}, {round(ty)})</div>
        <div>{correct ? "R" : "橙点"} ≈ ({round(tx)}, <b>{round(ry)}</b>)</div>
      </div>
      <p className="hands-feedback" role="status">{correct ? "横坐标没变，纵坐标变号了。R 就是两点的和。再左右拖动 Q，观察 R 走过的轨迹。"
        : ratio === 1 ? "T 和它的镜像到横轴一样远。注意 y² 不区分正负，所以镜像也在曲线上。"
          : ratio > 0 ? "还在横轴上方，继续往下拖。" : "已经过了横轴，向下还差约 " + (ry + ty).toFixed(2) + " 个单位。"}</p>
      <button className="hands-quiet" aria-expanded={help} onClick={() => guide(!help)}>{help ? "收起推导" : "为什么第三个交点在这里？"}</button>
      {help && <div className="hand-proof">
        <p>把直线 y = mx + b 代入曲线方程，得到</p>
        <p>x³ − m²x² − (2mb + 1)x + 1 − b² = 0。</p>
        <p>写成 (x − x₁)(x − x₂)(x − x₃)，对比 x² 的系数，三个横坐标之和就是 m²。</p>
        <p>m = (y₂ − y₁) / (x₂ − x₁) ≈ {round(slope)}</p>
        <p>x₃ = m² − (−1) − {paren(qx)} ≈ {round(tx)}</p>
      </div>}
    </div>
  </div>;
}

const residues = [0,1,2,3,4,5,6];
const grid = residues.slice().reverse().flatMap(y => residues.map(x => ({ x, y, fits: onGrid(x,y,7) })));
const total = grid.filter(point => point.fits).length;

function FieldDesk() {
  const [selected, select] = useState<number | null>(null);
  const [found, setFound] = useState<number[]>([]);
  const [show, reveal] = useState(false);
  const sample = selected === null ? null : grid[selected];
  const column = found.filter(i => grid[i].x === 3).length;
  return <div className="hands-grid hand-field-wrap">
    <figure className="hands-board">
      <div className="hand-field" aria-label="模 7 的坐标格">
        {grid.map(({x,y,fits},i) => {
          const hit = found.includes(i);
          return <div key={i} style={{gridColumn: x+2, gridRow: 7-y}}>
            <button aria-label={"坐标 " + x + ", " + y} aria-pressed={selected === i}
              data-hit={hit || (show && fits)} data-miss={selected === i && !fits}
              data-column={x === 3 && column < 2} onClick={() => {
                select(i);
                if (!hit && fits) setFound([...found, i]);
              }}>{hit ? "●" : selected === i ? "×" : show && fits ? "○" : ""}</button>
          </div>;
        })}
        {residues.map(n => <span key={n} style={{gridColumn: n + 2,gridRow: 8}}>{n}</span>)}
        {residues.map(n => <span key={n} style={{gridColumn: 1,gridRow: 7 - n}}>{n}</span>)}
        <span style={{gridColumn: 1,gridRow: 8}}>y∖x</span>
      </div>
      <figcaption>横向读 x，纵向读 y。已找到 {found.length} / {total} 个点。</figcaption>
    </figure>
    <div className="hands-notes">
      <h3>{found.length === total ? "找齐了所有方格里的点" : column < 2 ? "先找 x = 3 的两个点" : "换一列，还能找到哪些点？"}</h3>
      <p>换到模 7 的世界，横纵坐标都只有 0 到 6 七种取值。点一个格子，检查等式两边除以 7 的余数。</p>
      <div className="hands-formula">
        <div>y² ≡ x³ − x + 1　(mod 7)</div>
        {sample ? <>
          <div>左边　{sample.y}² ≡ <b>{mod(sample.y**2,7)}</b></div>
          <div>右边　{sample.x}³ − {sample.x} + 1 ≡ <b>{mod(cubic(sample.x),7)}</b></div>
        </> : <div>3³ − 3 + 1 = 25 ≡ 4</div>}
      </div>
      <p className="hands-feedback" role="status">{sample
        ? "点 (" + sample.x + ", " + sample.y + ") " + (sample.fits ? "在曲线上。" : "不满足等式。两边余数不同，试试同列的其他格子。")
        : "哪两个数平方后，除以 7 都余 4？"}</p>
      <p>实数里的上下翻转，在这里变成把 y 换成 −y 对 7 的余数。例如 2 和 5 互为相反数。图外还有一个无穷远点，是加法的零元。</p>
      <button className="hands-quiet" onClick={() => reveal(!show)} aria-pressed={show}>{show ? "隐藏空心提示" : "用空心圈标出其余点"}</button>
    </div>
  </div>;
}

export function CurveDesk() {
  const [finite, change] = useState(false);
  return <>
    <div className="hand-curve-views" role="group" aria-label="选择坐标系">
      <button aria-pressed={!finite} onClick={() => change(false)}>实数曲线</button>
      <button aria-pressed={finite} onClick={() => change(true)}>模 7 的点阵</button>
    </div>
    <div hidden={finite}><RealDesk /></div>
    <div hidden={!finite}><FieldDesk /></div>
  </>;
}

type Letter = Awaited<ReturnType<typeof signMessage>>;
type Verdict = Awaited<ReturnType<typeof checkMessage>>;

export function SignatureDesk() {
  const [original, write] = useState("明早九点见");
  const [received, edit] = useState("");
  const [letter, store] = useState<Letter>();
  const [verdict, mark] = useState<Verdict>();
  const [busy, wait] = useState(false);
  const [error, fail] = useState(false);

  async function submit() {
    if (busy) return;
    wait(true);
    fail(false);
    try {
      const signed = await signMessage(original);
      store(signed);
      edit(signed.message);
      mark(undefined);
    } catch { fail(true); }
    finally { wait(false); }
  }

  async function check() {
    if (busy || !letter) return;
    wait(true);
    fail(false);
    try { mark(await checkMessage(letter, received)); }
    catch { fail(true); }
    finally { wait(false); }
  }

  function change(text: string) {
    mark(undefined);
    edit(text);
    fail(false);
  }

  const changed = received !== letter?.message;
  function toggleReceived() {
    if (!letter) return;
    const [first, ...rest] = Array.from(letter.message);
    change(changed ? letter.message : (first === "今" ? "明" : "今") + rest.join(""));
  }

  const bytes = new TextEncoder().encode(original);
  const status = error ? "当前浏览器无法完成签名运算。请在支持 Web Crypto 的 HTTPS 页面使用。"
    : verdict ? verdict.verified ? "验签通过。换一个字再验一次，原签名会保持不变。" : "验签未通过。收到的文字已变，这份签名对应的是原文。"
      : !letter ? "先用临时私钥签名。密钥由浏览器生成，消息留在本机。"
        : changed ? "收件人看到的内容已变，仍用原来的公钥和签名验算。" : "签名已送达。现在用公钥核对，也可以先改一个字。";
  return <div className="hands-grid hand-sign">
    <figure className="hands-board">
      <div className="hand-letter">
        <label>发信人写下的原文
          <input type="text" maxLength={24} aria-label="原文" autoComplete="off" value={original} disabled={busy}
            onChange={e => { write(e.target.value); change(""); store(undefined); }} />
        </label>
        <div className="hand-bytes"><span>UTF-8 · {bytes.length} 字节</span>
          <code>{hexBytes(bytes.buffer) || "空消息"}</code></div>
        <button className="hands-action" disabled={busy} onClick={submit}>{letter ? "重新签名并发送" : "签名并发送"}</button>
      </div>
      <div className="hand-send" data-sent={!!letter}>
        <svg viewBox="0 0 28 38" aria-hidden="true"><path d="M14 0v35M5 25l9 10 9-10" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
        {letter ? "原文与 64 字节签名" : "等待发信人签名"}
      </div>
      <div className="hand-letter" data-waiting={!letter}>
        <label>收信人读到的文字
          <input type="text" aria-label="收件内容" maxLength={24} autoComplete="off" disabled={busy || !letter}
            placeholder="等待接收" value={received} onChange={e => change(e.target.value)} />
        </label>
        <div className="hand-row">
          <button className="hands-action" disabled={busy || !letter} onClick={check}>用公钥验签</button>
          <button className="hands-quiet" disabled={busy || !letter} onClick={toggleReceived}>{letter && changed ? "恢复原文" : "改一个字"}</button>
        </div>
      </div>
    </figure>
    <div className="hands-notes">
      <h3>签名里有两个数</h3>
      <p>浏览器先对文字的字节做 SHA-256，得到摘要 z。再用 ECDSA 签名，得到 r 和 s，各占 32 字节。</p>
      <div className="hand-outputs">
        <p>十六进制 · 各取前 6 字节</p>
        <div><span>原文摘要</span><code>{letter ? hexBytes(letter.digest,0,6) : "—"}</code></div>
        <div><span>签名 r</span><code>{letter ? hexBytes(letter.signature,0,6) : "—"}</code></div>
        <div><span>签名 s</span><code>{letter ? hexBytes(letter.signature,32,6) : "—"}</code></div>
        <div><span>收件摘要</span><code>{verdict ? hexBytes(verdict.digest,0,6) : "—"}</code></div>
      </div>
      <p className="hands-feedback" data-error={error || verdict?.verified === false} role="status">{busy ? "浏览器正在计算…" : status}</p>
      <details className="hand-proof">
        <summary>公钥、摘要和两个数怎样配合？</summary>
        <p>收信人用收到的文字计算摘要 z，公钥 Q 和约定的基点 G 都在 P-256 曲线上。先把签名中的 s 在模 n 下取乘法逆元 w，也就是 sw 除以 n 余 1。这里 n 是 G 的阶。</p>
        <div className="hands-formula">u = zw mod n　v = rw mod n<br />X = uG + vQ</div>
        <p>uG 表示曲线上的点 G 累加 u 次。验签时先检查签名整数的范围，再计算 X。X 必须是有限点，它的横坐标除以 n 的余数还要等于 r。这里由浏览器的 Web Crypto 完成核对。</p>
        <a href="/visual?chapter=curve">动手试两点相加 →</a>
      </details>
    </div>
  </div>;
}
