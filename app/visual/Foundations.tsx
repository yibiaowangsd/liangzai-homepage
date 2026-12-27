"use client";

import { useEffect, useState } from "react";
import { chord, cubic, letters, shiftLetter, signExample, type Point } from "./lesson-math";
import "./lessons.css";

type Frame = { step: number };
const at = (n: number, radius: number) => {
  const angle = n * Math.PI / 13;
  return [radius * Math.sin(angle), -radius * Math.cos(angle)].map(v => +v.toFixed(3));
};

// A five-letter example for each selectable starting letter.
const examples = [
  "APPLE", "BRAVE", "CLOUD", "DREAM", "EARTH", "FIELD", "GRAPE", "HOUSE", "INDEX",
  "JUICE", "KOALA", "LEMON", "MUSIC", "NORTH", "OCEAN", "PIANO", "QUEEN", "RIVER",
  "STONE", "TIGER", "UNDER", "VOICE", "WATER", "XENON", "YOUTH", "ZEBRA",
];

export function Caesar({ step }: Frame) {
  const [shift, setShift] = useState(3);
  const [input, setInput] = useState("Z");
  const { start, sum, end, output } = shiftLetter(input, shift);
  const moving = step >= 2;
  const wrapped = sum >= 26;
  const word = examples[start];
  const encrypted = [...word].map(letter => shiftLetter(letter, shift).output).join("");
  const notes = [
    ["从 " + input + " 出发", "先找到绿色的字母。把字母表首尾接起来，顺时针走一格，就到了下一个字母。"],
    ["从 0 数到 25", "A 占第一个位置，编号是 0。沿着字盘读一圈，最末的 Z 编号是 25。"],
    ["顺时针走 " + shift + " 格", "从 " + input + " 的编号算起，加上移位数。" + (wrapped ? "经过 Z 和 A 之间的刻线时，编号会从头开始。" : "这次还没走过 Z。")],
    ["把整圈扣掉", wrapped ? "26 格刚好是一圈。用总数减去 26，剩下的数就是终点的编号。" : "加起来还不到一圈，余数就是这个数本身。"],
    ["对照字盘读字母", "橙色落点的编号是 " + end + "，查外圈得到 " + output + "。" + (shift ? "同一个移位数适用于整段消息。" : "移位数为零，终点与起点重合。")],
    ["整行一起移", "把 " + word + " 的五个字母各移 " + shift + " 格。每一列的上下两个字母，在字盘上都相隔同样的步数。"],
  ];
  const arithmetic = [
    input, input + " → " + start, start + " + " + shift + " = " + sum,
    sum + " = 26 × " + (wrapped ? 1 : 0) + " + " + end, input + " → " + output, word + " → " + encrypted,
  ];
  return <div className="lesson">
    <figure className="lesson-wheel">
      <svg viewBox="-204 -204 408 408" role="img" aria-label={"字盘起点 " + input + (moving ? "，顺时针移 " + shift + " 格到 " + output : "")}>
        <circle r="198" fill="#f6f1e4" stroke="#7d846d" />
        <circle r="192" fill="none" stroke="#b8b5a3" />
        <circle r="148" fill="#fffef9" stroke="#b8b5a3" />
        <circle r="113" fill="none" stroke="#b8b5a3" strokeDasharray="1 5" />
        {Array.from(letters, (letter, i) => {
          const [x,y] = at(i,170);
          const [u,v] = at(i,131);
          const active = moving && i === end;
          const color = active ? "var(--rust)" : i === start ? "var(--accent)" : "";
          return <g key={letter}>
            <path d="M0 -191V-151" transform={"rotate(" + (i - .5) * 360 / 26 + ")"} stroke="#c7c5b4" />
            {color && <circle cx={x} cy={y} r="19" fill={color} />}
            <text x={x} y={y} fill={color ? "white" : "var(--ink)"} fontSize="23">{letter}</text>
            <text x={u} y={v} fill={color || "var(--muted)"} fontSize="16" opacity={step ? 1 : 0}>{i}</text>
          </g>;
        })}
        <g transform={"rotate(" + start * 360 / 26 + ")"}>
          <circle r="107" fill="none" stroke="var(--rust)" strokeWidth="4" pathLength="26"
            transform="rotate(-90)" className="lesson-arc" strokeDasharray={(moving ? shift : 0) + " 26"} />
          <circle cy="-107" r="5" fill="var(--accent)" />
          <g className="lesson-pointer" style={{ transform: "rotate(" + (moving ? shift * 360 / 26 : 0) + "deg)" }}>
            <path d="M-8 -93 0 -116 8 -93Z" fill={moving ? "var(--rust)" : "var(--accent)"} />
          </g>
        </g>
        <text y="-24" fontSize="38" fill="var(--accent)">{step === 0 ? input : step === 1 ? start : step < 4 ? start + " + " + shift : input + " → " + output}</text>
        <line x1="-59" x2="59" stroke="#bdc3b5" />
        <text y="27" fontSize="19" fill={moving ? "var(--rust)" : "var(--muted)"}>
          {step < 2 ? "A = 0" : step === 2 ? "= " + sum : sum + " mod 26"}
        </text>
        {step >= 3 && <text y="53" fontSize="19" fill="var(--rust)">= {end}</text>}
      </svg>
    </figure>
    <div className="lesson-side">
      <div className="lesson-adjust">
        <label>起点 <select value={input} onChange={e => setInput(e.target.value)}>
          {Array.from(letters, l => <option key={l}>{l}</option>)}
        </select></label>
        <label>移位 <input type="range" aria-label="移位格数" min="0" max="25" value={shift} onChange={e => setShift(Number(e.target.value))} /><b>{shift}</b></label>
      </div>
      <div key={step} className="lesson-prose">
        <h3>{notes[step][0]}</h3>
        <p>{notes[step][1]}</p>
        <div className="lesson-sum">{arithmetic[step]}</div>
      </div>
      <div className="lesson-words">
        <span>明文</span>{Array.from(word, (l,i) => <b key={i}>{l}</b>)}
        <span>密文</span>{Array.from(encrypted, (l,i) =>
          <b key={i} style={{ animationDelay: i * 120 + "ms" }}>{step === 5 || (step === 4 && word[i] === input) ? l : "·"}</b>)}
      </div>
    </div>
  </div>;
}

const presets: [Point, Point][] = [[[-1,1],[0,1]], [[0,1],[1,-1]]];
const coord = ([x,y]: Point) => "(" + x + ", " + y + ")";
const term = (x: number) => x < 0 ? "(" + x + ")" : x;

export function Curve({ step }: Frame) {
  const [choice, choose] = useState(0);
  const [p,q] = presets[choice];
  const { slope, intercept, third, result } = chord(p,q);
  const [x,y] = third;
  const xScale = choice ? 88 : 114;
  const yScale = choice ? 26 : 60;
  const X = (v: number) => (choice ? 205 : 232) + v * xScale;
  const Y = (v: number) => 176 - v * yScale;
  // Sample symmetrically about the x-axis, more densely near the vertical tangent.
  const min = -1.324717957244746;
  const points = Array.from({ length: 401 }, (_, i) => {
    const t = (i - 200) / 200;
    const a = min + (3.55 - min) * t * t;
    const b = Math.sign(t) * Math.sqrt(Math.max(0, cubic(a)));
    return X(a).toFixed(2) + "," + Y(b).toFixed(2);
  });
  const line = (a: number) => X(a) + " " + Y(slope * a + intercept);
  const notes = [
    ["两个点都在曲线上", "把点的横坐标代入右边，结果等于它的纵坐标的平方。先取 P 和 Q。", "P " + coord(p) + "　Q " + coord(q)],
    ["画出直线 PQ", "斜率 m 是纵坐标的变化量除以横坐标的变化量。直线的方程是 " + (slope ? "y = −2x + 1。" : "y = 1。"),
      "m = (" + q[1] + " − " + p[1] + ") / (" + q[0] + " − " + term(p[0]) + ") = " + slope],
    ["延长直线，找到 T", "把直线方程代入曲线方程，整理成首项为 x³ 的方程。三个根之和为 m²，减去已知的两个横坐标就得到第三个。", "x₃ = " + term(slope) + "² − " + term(p[0]) + " − " + q[0] + " = " + x],
    ["沿竖线翻到另一侧", "T 的横坐标保持不变，纵坐标变号。这个与 T 关于横轴对称的点 R，就是 P + Q。", "T " + coord(third) + " → R " + coord(result)],
    ["验算 R 是否在曲线上", "把 R 的坐标代回去。等式两边都等于 " + cubic(x) + "，所以得到的点也在这条曲线上。", term(-y) + "² = " + x + "³ − " + x + " + 1 = " + cubic(x)],
  ];
  return <div className="lesson">
    <figure className="lesson-graph">
      <svg viewBox="0 0 544 374" role="img" aria-label={"曲线上的 P " + coord(p) + "，Q " + coord(q) + (step >= 3 ? "，相加得 R " + coord(result) : "")}>
        <defs><clipPath id="lesson-plot"><rect x="30" y="8" width="504" height="336" /></clipPath></defs>
        <g clipPath="url(#lesson-plot)">
          {[-1,0,1,2,3].map(a => <path key={a} d={"M" + X(a) + " 8v336"} stroke="#e3e6dd" />)}
          {Array.from({ length: 13 }, (_, i) => i - 6).map(b =>
            <path key={b} d={"M30 " + Y(b) + "h504"} stroke="#e3e6dd" />)}
          <path d={"M30 176H528m-8 -4 8 4-8 4M" + X(0) + " 344V12m-4 8 4-8 4 8"} stroke="#82897d" fill="none" strokeWidth="1.4"/>
          <polyline points={points.join(" ")} stroke="var(--accent)" fill="none" strokeWidth="3.5" />
          <path className="lesson-line" d={"M" + line(p[0]) + " L" + line(q[0])} pathLength="1" strokeDasharray="1" strokeDashoffset={step >= 1 ? 0 : 1} />
          <path className="lesson-line" d={"M" + line(q[0]) + " L" + line(x + .32)} pathLength="1" strokeDasharray="1" strokeDashoffset={step >= 2 ? 0 : 1} />
          {step >= 3 && <path d={"M" + X(x) + " " + Y(y) + " V" + Y(-y)} stroke="var(--rust)" strokeWidth="2" strokeDasharray="5 4" />}
        </g>
        <g className="lesson-axis">
          {[-1,0,1,2,3].filter(v => X(v) <= 505).map(v => <text key={v} x={X(v)} y={358}>{v}</text>)}
          {(choice ? [-5,-3,-1,1,3,5] : [-2,-1,1,2]).map(v => <text key={v} x={16} y={Y(v)}>{v}</text>)}
          <text x="522" y="155">x</text><text x={X(0) + 19} y="18">y</text>
        </g>
        {[p,q,third,result].map(([a,b], i) => <g key={i} className="lesson-mark" style={{
          opacity: i < 2 || step >= i ? 1 : 0, transform: "translate(" + X(a) + "px," + Y(i === 3 && step < 3 ? y : b) + "px)",
        }} fill={i < 2 ? "var(--accent)" : "var(--rust)"}>
          <circle r="7.5" stroke="white" strokeWidth="2" />
          <text x={i === 0 ? -18 : 18} y={b < 0 ? 19 : -17}>{"PQTR"[i]}</text>
        </g>)}
      </svg>
      <figcaption>y² = x³ − x + 1</figcaption>
    </figure>
    <div className="lesson-side">
      <div className="lesson-adjust"><label>选一组点
        <select value={choice} onChange={e => choose(Number(e.target.value))}>
          <option value={0}>水平线</option><option value={1}>斜线</option>
        </select></label></div>
      <div className="lesson-prose" key={step}>
        <h3>{notes[step][0]}</h3><p>{notes[step][1]}</p>
        <div className="lesson-sum">{notes[step][2]}</div>
      </div>
      <p className="lesson-foot">P + Q = {step >= 3 ? "R " + coord(result) : "?"}</p>
    </div>
  </div>;
}

function KeyDrawing({ x, label }: { x: number; label: string }) {
  return <g transform={"translate(" + x + " 73)"}>
    <circle r="34" fill="#f5f1e6" stroke="#b7b5a4" />
    <g stroke="var(--accent)" fill="none" strokeWidth="4" transform="rotate(-33)">
      <circle cx="-12" r="9" /><path d="M-3 0H22M10 0v10M19 0v7"/>
    </g>
    <text y="56" fontSize="18">{label}</text>
  </g>;
}

export function Signature({ step }: Frame) {
  const [message, setMessage] = useState("明早九点见");
  const [result, setResult] = useState<Awaited<ReturnType<typeof signExample>>>();
  const [failure, setFailure] = useState<string>();
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      signExample(message).then(data => {
        if (active) { setFailure(undefined); setResult(data); }
      }, () => { if (active) setFailure(message); });
    }, 150);
    return () => { clearTimeout(timer); active = false; };
  }, [message]);
  const current = result?.message === message && failure !== message ? result : undefined;
  const sent = step >= 3;
  const signed = step >= 2 && current;
  const verified = step === 4 && current?.verified;
  const notes = [
    ["约好见面的时间", "试着改写下面这句话。浏览器把它编码成 UTF-8 字节，作为签名的输入。"],
    ["一对钥匙，各有分工", "浏览器为这条消息生成一对临时密钥。发信人保管私钥，收信人预先拿到可信的公钥。"],
    ["用私钥签名", "浏览器用 SHA-256 计算消息摘要，再用 ECDSA 和私钥生成签名。印章表示这段签名数据。"],
    ["把两样东西送过去", "消息和签名一起交给收信人，私钥仍留在发信人手里。消息内容一路都能读到。"],
    ["用公钥核对", "收信人把原消息、签名和公钥交给浏览器。只有三者匹配，验签才会通过。"],
  ];
  return <div className="lesson">
    <figure className="lesson-letter">
      <svg viewBox="0 0 520 336" role="img" aria-label={notes[step][0]}>
        <path d="M260 13V319" stroke="#cccfc3" strokeDasharray="3 6" />
        {[116,404].map((x,i) => <text key={x} x={x} y="16" fontSize="19">{i ? "收信人" : "发信人"}</text>)}
        <g opacity={step >= 1 ? 1 : .16}>
          <KeyDrawing x={116} label="私钥" /><KeyDrawing x={404} label="公钥" />
          <path stroke="var(--accent)" strokeWidth="2" d="M116 146v30m-6 -8 6 8 6 -8" fill="none" opacity={signed && !sent ? 1 : 0}/>
          <path stroke="var(--accent)" strokeWidth="2" d="M404 146v30m-6 -8 6 8 6 -8" fill="none" opacity={step === 4 ? 1 : 0}/>
        </g>
        {[116,404].map(x => <rect key={x} x={x-103} y="185" width="206" height="112" rx="4" stroke="#b3baaa" fill="none" strokeDasharray="5 4" />)}
        <path stroke={sent ? "var(--accent)" : "#b3baaa"} strokeWidth="2" d="M231 242h56m-10 -7 10 7-10 7" fill="none" />
        <g className="lesson-envelope" style={{ transform: "translateX(" + (sent ? 288 : 0) + "px)" }}>
          <rect x="13" y="185" width="206" height="112" rx="4" stroke="#9d9a86" fill="#f6f1e4" />
          <path d="M13 185l103 68 103 -68M13 297l73 -64m133 64-73 -64" fill="none" stroke="#bdb59c" />
          <text x="116" y="209" fontSize="18">{Array.from(message).slice(0,8).join("") || "（空消息）"}</text>
          {signed && <g transform="translate(116 255)">
            <circle r="24" fill="var(--rust)" />
            <circle r="20" stroke="#f6ebe2" fill="none" />
            <text fontSize="23" fill="white">签</text>
          </g>}
        </g>
        <text x={sent ? 404 : 116} y="320" fontSize="18" fill={verified ? "var(--accent)" : "var(--muted)"}>
          {verified ? "✓ 验签通过" : signed ? "消息和签名" : "消息"}
        </text>
      </svg>
      <figcaption>ECDSA · P-256 · SHA-256</figcaption>
    </figure>
    <div className="lesson-side">
      <div className="lesson-prose" key={step}><h3>{notes[step][0]}</h3><p>{notes[step][1]}</p></div>
      <label className="lesson-message">演示消息
        <input type="text" value={message} maxLength={8} onChange={e => setMessage(e.target.value)} autoComplete="off" />
      </label>
      <div className="lesson-bytes" aria-live="polite">
        {failure === message ? <p>当前环境无法调用 Web Crypto。请用支持此接口的浏览器通过 HTTPS 访问。</p> : <>
          <p>消息　{new TextEncoder().encode(message).length} 字节</p>
          <p>公钥　<code>{step >= 1 && current ? current.key + " …" : "—"}</code></p>
          <p>签名　<code>{signed ? current.signature + " …" : "—"}</code></p>
          <p>{step === 4 && current ? (verified ? "核对通过，签名长度为 " + current.size + " 字节。" : "核对未通过。") : "公钥和签名只显示前 6 个字节。"}</p>
        </>}
      </div>
    </div>
  </div>;
}
