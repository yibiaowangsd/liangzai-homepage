"use client";

import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { aesExample, binary, hex, mixFactors, shaExample, shiftSource, wordTerms, xorByte } from "./block-math";
import "./blocks.css";

type Frame = { step: number };
const word = (n: number) => hex(n, 8);
const line = (n: number) => Array.from({ length: n }, (_, i) => i);

function Plate({ drawing, children }: { drawing: ReactNode; children: ReactNode }) {
  return <div className="bv"><div className="bv-layout">
    <div className="bv-figure">{drawing}</div>
    <div className="bv-notes">{children}</div>
  </div></div>;
}

function Arrow() {
  return <svg className="bv-arrow" aria-hidden="true" viewBox="0 0 60 20" fill="none">
    <path d="M1 10H57M47 2L57 10 47 18" stroke="currentColor" strokeWidth="1.7" />
  </svg>;
}

export function Xor({ step }: Frame) {
  const [key, setKey] = useState(0xb6);
  const [bit, setBit] = useState(1);
  const plain = "A".charCodeAt(0);
  const cipher = xorByte(plain, key);
  const decoding = step === 4;
  const source = decoding ? cipher : plain;
  const result = xorByte(source, key);
  const labels = decoding ? ["密文", "密钥", "明文"] : ["明文", "密钥", "密文"];
  const rows = [source, key, result].map(binary);
  const visible = Math.min(3, step + 1);
  const [x, y, z] = rows.map(row => row[bit]);
  const drawings = <div className="bv-xor">
    <div className="bv-x-equation" key={step}>
      {step === 0 ? <>
        <span><small>字符</small>A</span><Arrow />
        <span><small>十进制</small>65</span><Arrow />
        <span><small>十六进制</small>41</span>
      </> : <>
        <span><small>{labels[0]}</small>{hex(source)}<sub>16</sub></span><i>⊕</i>
        <span><small>密钥</small>{hex(key)}<sub>16</sub></span><i>=</i>
        <span><small>{labels[2]}</small>{step < 2 ? "?" : <>{hex(result)}<sub>16</sub></>}</span>
      </>}
    </div>
    <div className="bv-tape" role="group" aria-label="逐位查看二进制数">
      <div className="bv-tape-head"><small>位值</small>{labels.slice(0, visible).map(v => <span key={v}>{v}</span>)}</div>
      {line(8).map(i => <button type="button" key={i} aria-pressed={bit === i} onClick={() => setBit(i)}
        aria-label={`从左第 ${i + 1} 位，${rows.slice(0, visible).map((r, j) => labels[j] + r[i]).join("，")}`}>
        <small>{2 ** (7 - i)}</small>
        {rows.slice(0, visible).map((r, j) => <span key={labels[j]} data-value={r[i]} data-result={j === 2 || undefined}
          style={{ "--order": i } as CSSProperties}>{r[i]}</span>)}
      </button>)}
    </div>
    <div className="bv-caption">
      <span>点选一列，查看这一位</span>
      {step >= 1 && <button type="button" onClick={() => setKey(crypto.getRandomValues(new Uint8Array(1))[0])}>重新抽取密钥</button>}
    </div>
  </div>;
  return <Plate drawing={drawings}>
    <h3>{["一个字母，八个位置", "给每一位配一个随机数", "相同写 0，不同写 1", "把八位合成一个字节", "同一把密钥，再算一次"][step]}</h3>
    {step === 0 && <>
      <p>字母 A 的 ASCII 编码是 65。把它写成八位二进制，只有位值为 64 和 1 的两列写 1。</p>
      <div className="bv-formula">64 + 1 = 65<br />{binary(plain)}<sub>2</sub> = 41<sub>16</sub></div>
      <p>选中这一列的位值为 {2 ** (7 - bit)}，贡献是 {x} × {2 ** (7 - bit)}。</p>
    </>}
    {step === 1 && <>
      <p>一次一密要求双方事先秘密共享一串随机位。每位独立、等概率取 0 或 1，长度与明文相同，只用一次。</p>
      <div className="bv-formula">K = {binary(key)}<sub>2</sub></div>
      <p>这里公开一组示例值。点「重新抽取密钥」可让浏览器另取八位。</p>
    </>}
    {step === 2 && <>
      <p>符号 ⊕ 表示异或。上下两位单独计算，不进位，也不用等隔壁一列。</p>
      <div className="bv-formula">{x} ⊕ {y} = {z}</div>
      <div className="bv-truth">{["00", "01", "10", "11"].map(pair => <span key={pair} data-on={pair === x + y}>
        {pair[0]} ⊕ {pair[1]} = {pair[0] === pair[1] ? 0 : 1}
      </span>)}</div>
    </>}
    {step === 3 && <>
      <p>按原顺序读出最下面一排。每四位可以合写成一个十六进制数字，八位正好写成两个。</p>
      <div className="bv-formula">{rows[2].slice(0, 4)} {rows[2].slice(4)}<sub>2</sub> = {hex(cipher)}<sub>16</sub></div>
      <p>从左数第 {bit + 1} 位，密钥是 {y}，所以这一位{y === "1" ? "翻转" : "不变"}。</p>
    </>}
    {step === 4 && <>
      <p>收信人把密文与同一串密钥逐位异或。密钥为 1 的位置翻转两次，为 0 的位置始终不变。</p>
      <div className="bv-formula">{x} ⊕ {y} = {z}<br />{hex(cipher)} ⊕ {hex(key)} = {hex(result)}<sub>16</sub></div>
      <p>恢复出的字节是 {binary(result)}，按 ASCII 读回来，就是字母 A。</p>
    </>}
  </Plate>;
}

const aes = aesExample();
const matrixOrder = line(16).map(i => i % 4 * 4 + Math.floor(i / 4));

function Squares({ values, selected, step, onPick }: {
  values: number[]; selected: number; step: number; onPick?: (i: number) => void;
}) {
  const order = step === 0 && !onPick ? line(16) : matrixOrder;
  return <div className="bv-squares" data-output={!!onPick} data-move={step === 3 && !!onPick}>
    {order.map(i => {
      const row = i % 4;
      // A mixed output uses a whole column, pulled from different columns before ShiftRows.
      const column = Math.floor(selected / 4);
      const sourceColumn = (column + (step === 6 ? row : 0)) % 4;
      const mixed = !onPick && (step === 4 || step === 6);
      const focused = mixed ? Math.floor(i / 4) === sourceColumn : i === selected;
      const props = {
        "data-active": focused || undefined,
        "data-near": (step === 4 && Math.floor(i / 4) === column) || (step === 3 && row === selected % 4) || undefined,
        style: { "--order": i, "--move": (shiftSource(i) - i) / 4 } as CSSProperties,
      };
      return onPick ? <button key={i} type="button" {...props} aria-pressed={focused}
        aria-label={`第 ${row + 1} 行第 ${Math.floor(i / 4) + 1} 列，${hex(values[i])}`} onClick={() => onPick(i)}>
        <span>{hex(values[i])}</span>
      </button> : <span key={i} {...props}>{hex(values[i])}</span>;
    })}
  </div>;
}

export function Aes({ step }: Frame) {
  const [pick, setPick] = useState<{ at: number; i: number } | null>(null);
  const [round, setRound] = useState(9);
  const i = pick?.at === step ? pick.i : step === 0 || step === 3 ? 1 : 0;
  const row = i % 4, col = Math.floor(i / 4);
  const first = aes.rounds[0], last = aes.rounds[9], current = aes.rounds[round - 1];
  const source = step === 3 || step === 7 ? shiftSource(i) : i;
  const from = [aes.plain, aes.plain, first.input, first.sub, first.shift, first.mix!, current.input, last.input][step];
  const to = [aes.plain, aes.initial, first.sub, first.shift, first.mix!, first.output, current.output, last.output][step];
  const inName = ["明文字节", "明文矩阵", "初始轮后", "代换后", "移位后", "列混合后", `第 ${round - 1} 轮后`, "第 9 轮后"][step];
  const outName = ["按列填入", "初始轮后", "代换后", "移位后", "列混合后", "第 1 轮后", `第 ${round} 轮后`, "密文矩阵"][step];
  const key = step === 1 ? aes.key : step === 5 ? first.key : step === 6 ? current.key : last.key;
  const annotation = ["明文", "初始密钥", "代换结果", "移位结果", "混合结果", "第 1 轮密钥", `第 ${round} 轮密钥`, "密文"][step];
  const sequence = step === 1 || step === 5 || step === 6 ? key : to;
  const diagram = <div className="bv-aes">
    <div className="bv-matrices">
      <div><p>{inName}</p><Squares values={from} selected={source} step={step} /></div>
      <div className="bv-path" key={step}><Arrow /></div>
      <div><p>{outName}</p><Squares key={step + "-" + round} values={to} selected={i} step={step} onPick={n => setPick({ at: step, i: n })} /></div>
    </div>
    <div className="bv-caption"><span>每格 1 字节，十六进制</span><span>点选右表任一格</span></div>
    <div className="bv-ribbon">
      <span>{annotation}</span>
      <code>{sequence.map((value, n) => <span key={n} data-on={i === n}>{hex(value)}</span>)}</code>
    </div>
  </div>;
  return <Plate drawing={diagram}>
    <h3>{["十六个字节排成方阵", "先叠上初始密钥", "按表替换每一个字节", "每行向左错开几格", "同一列，四个字节一起算", "换用第一轮密钥", "再做八轮", "最后一轮省去列混合"][step]}</h3>
    {step === 0 && <>
      <p>AES 每次处理 128 位，也就是 16 个字节。按左表的阅读顺序取数，每四个字节自上而下填满右表的一列。</p>
      <div className="bv-formula">第 {i + 1} 字节　{hex(to[i])}<br />第 {row + 1} 行，第 {col + 1} 列</div>
      <p>这组明文和密钥取自 FIPS 197 的 AES-128 标准示例。</p>
    </>}
    {(step === 1 || step === 5) && <>
      <p>{step === 1 ? "AES-128 使用 16 字节的密钥。每格与密钥中相同位置的字节做异或，得到第一轮的输入。" :
        "密钥扩展从初始密钥依次生成十把轮密钥。列混合之后，逐格异或第一把轮密钥，第一轮就完成了。"}</p>
      <div className="bv-formula">{hex(from[i])} ⊕ {hex(key[i])} = {hex(to[i])}</div>
      <p>下方密钥按列排列。选中第 {i + 1} 个字节，{binary(from[i])} 与 {binary(key[i])} 异或得到 {binary(to[i])}。</p>
    </>}
    {step === 2 && <>
      <p>标准给出一张有 256 个位置的代换表，叫作 S 盒。每个字节用前一位十六进制数找行，后一位找列。</p>
      <div className="bv-formula">S[{hex(from[i])[0]}, {hex(from[i])[1]}] = {hex(to[i])}</div>
      <p>查表后，{hex(from[i])} 变成 {hex(to[i])}。它在方阵中的位置不变。</p>
    </>}
    {step === 3 && <>
      <p>从上到下，四行分别向左循环移动 0、1、2、3 格。越过左边界的字节从右边接回来。</p>
      <div className="bv-formula">第 {row + 1} 行，左移 {row} 格<br />{hex(to[i])}　列 {Math.floor(source / 4) + 1} → 列 {col + 1}</div>
      <p>浅绿色标出整行，朱红色标出这个字节原来的位置。</p>
    </>}
    {step === 4 && <>
      <p>每个新字节由同列的四个旧字节算出。各自乘上对应系数，再把四个乘积异或。</p>
      <div className="bv-formula bv-mix">{mixFactors(row).map((v, j) => <span key={j}>{j > 0 && " ⊕ "}{hex(v)}·{hex(from[col * 4 + j])}{j === 1 && <br />}</span>)} = {hex(to[i])}</div>
      <p>乘法在有限域 GF(2⁸) 中进行。<br />约简多项式为 x⁸ + x⁴ + x³ + x + 1。</p>
    </>}
    {step === 6 && <>
      <p>每轮依次做字节代换、行移位、列混合、轮密钥加。朱红色的四格会移到同一列。</p>
      <div className="bv-dial"><label>查看第 {round} 轮<input type="range" min="2" max="9" value={round}
        onChange={event => setRound(Number(event.target.value))} /></label><small>2 — 9 轮</small></div>
      <p>本轮列混合后，选中位置的最后一步为 {hex(current.mix![i])} ⊕ {hex(key[i])} = {hex(to[i])}。</p>
    </>}
    {step === 7 && <>
      <p>第十轮只做字节代换、行移位和轮密钥加。按列读出右表，就是这个分组的完整密文。</p>
      <div className="bv-formula">{hex(last.shift[i])} ⊕ {hex(last.key[i])} = {hex(to[i])}</div>
      <p>选中位置的移位结果为 {hex(last.shift[i])}，最后一把轮密钥在此处的字节为 {hex(last.key[i])}。</p>
    </>}
  </Plate>;
}

type HashTrace = ReturnType<typeof shaExample>;

function MessageBlock({ trace, step, selected, onPick }: Frame & {
  trace: HashTrace; selected: number; onPick: (index: number) => void;
}) {
  const { padded, bytes: raw } = trace;
  return <div className="bv-message">
    {line(16).map(index => {
      const cells = line(4).map(j => {
        const n = index * 4 + j;
        const type = n < raw.length ? "text" : n === raw.length ? "mark" : n < 56 ? "zero" : "size";
        const shown = step >= 2 || type === "text" || step === 1 && type === "mark";
        return <span key={n} data-type={shown ? type : "none"} style={{ "--order": n } as CSSProperties}>
          {shown ? hex(padded[n]) : "·"}
        </span>;
      });
      return step === 3 ? <button type="button" key={index} onClick={() => onPick(index)}
        aria-pressed={selected === index} aria-label={`W ${index}，${word(trace.words[index])}`}>{cells}</button> : <div key={index}>{cells}</div>;
    })}
  </div>;
}

function Compression({ trace, t }: { trace: HashTrace; t: number }) {
  const round = trace.rounds[t];
  return <div className="bv-registers">
    <div><span>变量</span><span>本轮输入</span><span>来源</span><span>本轮输出</span></div>
    {round.input.map((value, j) => <div key={j} data-special={j === 0 || j === 4}>
      <b>{"abcdefgh"[j]}</b><code>{word(value)}</code>
      <span>{["T₁ + T₂", "a", "b", "c", "d + T₁", "e", "f", "g"][j]}</span>
      <code key={t} style={{ "--order": j } as CSSProperties}>{word(round.output[j])}</code>
    </div>)}
  </div>;
}

function HashOutput({ trace, selected, onPick }: { trace: HashTrace; selected: number; onPick: (i: number) => void }) {
  return <div className="bv-registers bv-output">
    <div><span>初始值</span><span>第 64 轮后</span><span>相加结果</span></div>
    {trace.digest.map((n, j) => <button type="button" key={j} onClick={() => onPick(j)} aria-pressed={j === selected}>
      <code>{word(trace.initialWords[j])}</code>
      <code>{word(trace.registers[j])}</code>
      <code style={{ "--order": j } as CSSProperties}>{word(n)}</code>
    </button>)}
  </div>;
}

export function Hash({ step }: Frame) {
  const [text, setText] = useState("abc");
  const [selected, setSelected] = useState(0);
  const [expanded, setExpanded] = useState(32);
  const [t, setT] = useState(0);
  const [part, setPart] = useState(0);
  const trace = useMemo(() => shaExample(text), [text]);
  const { bytes: raw, words, rounds, digest } = trace;
  const length = raw.length * 8;
  const terms = wordTerms(words, expanded);
  const visual = <div className="bv-hash">
    <div className="bv-hash-field">
      <label>输入<input type="text" maxLength={12} value={text} spellCheck={false} autoComplete="off"
        onChange={event => setText(event.target.value)} aria-label="SHA-256 示例文字" title="短消息示例，最多 12 个 UTF-16 码元" /></label>
      <span>{raw.length} 字节</span>
      <button type="button" onClick={() => setText(text === "abc" ? "中文" : "abc")}>{text === "abc" ? "试试中文" : "恢复 abc"}</button>
    </div>
    {step < 4 ? <>
      <MessageBlock key={step} trace={trace} step={step} selected={selected} onPick={setSelected} />
      <div className="bv-caption bv-key">
        <span>每格一字节</span><span data-dot="text">原文</span>
        {step > 0 && <span data-dot="mark">标记位</span>}
        {step > 1 && <><span data-dot="zero">补零</span><span data-dot="size">长度</span></>}
      </div>
    </> : step === 4 ? <>
      <div className="bv-terms">
        {terms.map((term, j) => <div key={j}>
          <span>{j ? "+" : ""}</span>
          <span>{["W", "σ₀(W", "W", "σ₁(W"][j]}<sub>{expanded - [16, 15, 7, 2][j]}</sub>{j % 2 === 1 && ")"}</span>
          <code>{word(term)}</code>
        </div>)}
        <div><span>=</span><span>W<sub>{expanded}</sub></span><code key={expanded}>{word(words[expanded])}</code></div>
      </div>
      <div className="bv-caption">十六进制，结果只保留低 32 位</div>
    </> : step === 5 ? <>
      <Compression trace={trace} t={t} />
      <div className="bv-caption"><span>W<sub>{t}</sub> = {word(words[t])}</span><span>K<sub>{t}</sub> = {word(rounds[t].k)}</span></div>
    </> : <>
      <HashOutput trace={trace} selected={part} onPick={setPart} />
      <div className="bv-caption">点选一行，在摘要中找到对应的 32 位</div>
    </>}
  </div>;
  return <Plate drawing={visual}>
    <h3>{["把文字写成字节", "在末尾添一个 1", "留出八个字节写长度", "每四个字节读成一个字", "十六个字扩展到六十四个", "八个变量，更新六十四次", "拼出 256 位摘要"][step]}</h3>
    {step === 0 && <>
      <p>SHA-256 处理的是比特串。这里先按 UTF-8 编码，方格中显示十六进制字节，按行从左向右读。</p>
      <div className="bv-formula">{raw.length} × 8 = {length} 位</div>
      <p>{raw.length ? <>第一个字节 {hex(raw[0])} 写成二进制是 {binary(raw[0])}。</> : "空字符串没有原文字节，仍然需要填充。"}可以改写输入，观察方格变化。</p>
    </>}
    {step === 1 && <>
      <p>原文恰好在字节边界结束。紧接着写一个 1，再用七个 0 填完这个字节，得到十六进制的 80。</p>
      <div className="bv-formula"><strong>1</strong>0000000<sub>2</sub> = 80<sub>16</sub></div>
      <p>填充从第 {raw.length + 1} 个字节开始。即使原文为空，也要加这个标记。</p>
    </>}
    {step === 2 && <>
      <p>从标记位之后一直补 0，直到前 448 位填满。最后 64 位按高位在前的顺序写入原文的位数 {length}。</p>
      <div className="bv-formula">{length} + 1 + {447 - length} + 64<br />= 512 位</div>
      <p>末行的长度字段是 <code>{hex(length, 16)}</code>。本例的短消息恰好填成一块。</p>
    </>}
    {step === 3 && <>
      <p>每个 512 位消息块先切成 16 个字，编号从 0 到 15。一个字有 32 位，最左边的字节放在高位。</p>
      <div className="bv-formula">W<sub>{selected}</sub> = {word(words[selected])}</div>
      <p>这组是第 {selected * 4 + 1} 到第 {selected * 4 + 4} 个字节。点选另一组，查看对应的字。</p>
    </>}
    {step === 4 && <>
      <p>从 W₁₆ 开始，每次取四个已有的字。其中两个先移位、旋转并异或，再把四项相加。</p>
      <div className="bv-dial"><label>查看 W<sub>{expanded}</sub><input type="range" min="16" max="63" value={expanded}
        onChange={event => setExpanded(Number(event.target.value))} /></label><small>16 — 63</small></div>
      <p className="bv-math-note">σ₀(x) = R₇(x) ⊕ R₁₈(x) ⊕ (x ≫ 3)<br />σ₁(x) = R₁₇(x) ⊕ R₁₉(x) ⊕ (x ≫ 10)</p>
      <p>R 表示循环右移，≫ 表示右移并补零。</p>
    </>}
    {step === 5 && <>
      <p>每轮把消息字 W 和固定常数 K 与变量一起运算，得到 T₁、T₂。a 和 e 的新值取和的低 32 位，其余六格接收旧值。</p>
      <div className="bv-dial"><label>查看第 {t + 1} 轮<input type="range" min="0" max="63" value={t}
        onChange={event => setT(Number(event.target.value))} /></label><small>1 — 64 轮</small></div>
      <div className="bv-formula">T₁ = {word(rounds[t].t1)}<br />T₂ = {word(rounds[t].t2)}</div>
    </>}
    {step === 6 && <>
      <p>把最后的八个变量分别加到八个初始值上，每项只留低 32 位。把结果从上往下连起来，共 64 个十六进制数字。</p>
      <code className="bv-digest">{digest.map((v, j) => <span key={j} data-on={j === part}>{word(v)}</span>)}</code>
      <p>8 × 32 = 256 位。改写上方的输入，摘要会随之重新计算。</p>
    </>}
  </Plate>;
}
