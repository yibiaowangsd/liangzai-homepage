"use client";

import { useState } from "react";
import { alphabet, rotorLetters, rotorTrace, vigenereTrace, wiring, wrapRibbon } from "./classical-math";
import "./classical.css";

type SceneProps = { step: number };

const message = "MEETATTHEOAK";

export function Scytale({ step }: SceneProps) {
  const [rows, setRows] = useState(3);
  const { cells, turns, groups, ciphertext } = wrapRibbon(message, rows);
  const wound = step >= 1 && step <= 3;
  const opened = step >= 4;
  const width = 300 / turns;
  const height = 136 / rows;
  const strip = groups.join(" ");
  const firstLine = cells.slice(0, turns).map(cell => cell.stripIndex + 1).join("  ");
  const lessons = [
    ["先备一条空白纸带", "把 MEET AT THE OAK 里的空格去掉，先排好 12 个字母。下方的数字表示纸带上的格子编号。"],
    ["一圈就是一列", `纸带从棒的一端绕到另一端。把棒面摊开看，每列从上到下有 ${rows} 格，正好是纸带的一圈。`],
    ["沿棒身从左往右写", `把前 ${turns} 个字母写在同一行。相邻的两个字母分别落在两圈纸带上，位置编号相差 ${rows}。`],
    ["转一转，接着写", `每写完一行，把棒转过一格。写满 ${rows} 行后，每个字母都落在纸带上了。`],
    ["从棒上解下纸带", `第一圈上的 ${groups[0]} 会连在一起。看下方纸带，原来在同一列的字母现在相邻了。`],
    ["顺着纸带读", `从头到尾，依次读完 ${turns} 圈。字母还是原来的 12 个，排列顺序已经改变。空格只用来标示每一圈。`],
  ];
  const [title, detail] = lessons[step];
  return <div className="classic-scene">
    <figure className="classic-figure">
      <svg viewBox="0 0 480 350" role="img" aria-label={opened ? `展开后的纸带，依次为 ${strip}` : `棒面展开示意，${rows} 行 ${turns} 列。已写 ${step < 2 ? 0 : step === 2 ? turns : message.length} 个字母。`}>
        {/* Cylinder and grain. The diagram below cuts the surface along its top edge. */}
        <g stroke="#765437" fill="none">
          <path d="M42 18H430 A17 38 0 1 1 430 94H42 A17 38 0 1 1 42 18Z" fill="#efdfbd" strokeWidth="1.6" />
          <path d="M42 18C66 18 66 94 42 94" opacity=".6" />
          {Array.from({ length: 12 }, (_, i) => {
            const y = 23 + i * 6;
            return <path key={i} d={`M${43 - 15 * Math.sin((i + 1) * Math.PI / 13)} ${y} q48 ${5 * Math.sin(i * 3)} 106 0t115 0t153 0`} strokeWidth=".8" opacity=".38" />;
          })}
          <path d="M43 86Q166 91 429 84V93H42Z" fill="#78502f" opacity=".13" stroke="none" />
          <ellipse cx="430" cy="56" rx="17" ry="38" fill="#dbc399" strokeWidth="1.6" />
          {[4, 8, 12].map(r => <ellipse key={r} cx="430" cy="56" rx={r} ry={2.4 * r} strokeWidth=".9" opacity=".52" />)}
        </g>
        <g>
          {groups.map((_, col) => {
            const x = 90 + col * width;
            return <g key={col} className="classic-band" opacity={wound ? 1 : 0} style={{ transitionDelay: (wound ? col : turns - col - 1) * 60 + "ms" }}>
              <path d={`M${x - 9} 16h${width}q17 34 18 80h-${width}q-1 -46 -18 -80Z`} stroke="#8e8168" fill="#fff9e8" strokeWidth="1.25" />
              <path d={`M${x + 8} 84h${width}l1 11h-${width}Z`} fill="#bfae84" opacity=".22" />
              {step >= 2 && <text x={x + width / 2} y="56" className="classic-rod-letter" key={step}>{message[(step === 2 ? 0 : rows - 1) * turns + col]}</text>}
            </g>;
          })}
        </g>
        <path d="M81 98L90 133M399 98L390 133" stroke="#b8ac94" strokeDasharray="3 4" fill="none" />
        {groups.map((_, col) => <text key={col} className="classic-grid-label" x={90 + width * (col + .5)} y="119">第 {col + 1} 圈</text>)}
        {Array.from({ length: rows }, (_, row) => <g key={row} opacity={step >= 2 && (step > 2 || !row) ? 1 : .28}>
          <path d={`M25 ${137 + (row + .5) * height}h50l-7 -6m7 6l-7 6`} fill="none" stroke="var(--accent)" strokeWidth="2" />
        </g>)}
        {cells.map(({ row, column, stripIndex, letter }) => {
          const x = 90 + column * width;
          const y = 137 + row * height;
          return <g key={stripIndex}>
            <rect x={x} y={y} width={width} height={height} fill={opened && column === 0 ? "#f7e4d8" : "#f8f6ec"} stroke="#c1bba8" />
            {!wound && <text x={x + width / 2} y={y + height / 2} fill={opened && column === 0 ? "var(--rust)" : "var(--muted)"} className="classic-cell-copy">{letter}</text>}
          </g>;
        })}
        {opened && <path className="classic-flow" pathLength="1" d="M397 138h13v133l-6 -8m6 8l6 -8" stroke="var(--rust)" strokeWidth="2.4" fill="none" />}
        <path d="M18 302H462V339H18Z" fill="none" stroke="#bdb8a4" strokeDasharray="5 5" />
        {cells.map(({ letter, row, column, stripIndex }) => {
          const x = wound ? 90 + width * (column + .5) : 18 + 37 * (stripIndex + .5);
          const y = wound ? 137 + height * (row + .5) : 320.5;
          const w = wound ? width : 37;
          const h = wound ? height : 37;
          const written = step >= 3 || (step === 2 && row === 0);
          const highlight = opened && (step === 5 || !column);
          const highlightRow = (step === 2 && !row) || (step === 3 && row > 0);
          return <g className="classic-tile" key={stripIndex} style={{
            transform: `translate(${x}px, ${y}px)`,
            transitionDelay: (wound ? column : turns - 1 - column) * 45 + "ms",
          }}>
            <rect x={-w / 2} y={-h / 2} width={w} height={h}
              fill={highlight ? (column % 2 ? "#f6d9c7" : "#fbeadd") : highlightRow ? "#d8e8dd" : "#fff9e8"}
              stroke={highlight ? "var(--rust)" : "#968d74"} />
            {written && <text className="classic-letter" x={0} y={0} fill={opened ? "var(--rust)" : "var(--accent)"}
              style={{ animationDelay: (row * turns + column) * 34 + "ms" }}>{letter}</text>}
            {written && wound && <text className="classic-slot" x={-w / 2 + 10} y={-h / 2 + 10}>{stripIndex + 1}</text>}
            {!written && <text className="classic-number" x={0} y={0}>{stripIndex + 1}</text>}
          </g>;
        })}
        {step === 5 && groups.slice(1).map((_, i) => <path key={i} d={`M${18 + (i + 1) * rows * 37} 298v45`} stroke="var(--rust)" strokeWidth="2.6" />)}
      </svg>
      <figcaption>木棒 · 棒面展开图 · 纸带</figcaption>
    </figure>
    <div className="classic-notes">
      <label className="classic-control">每圈字母数
        <select value={rows} onChange={e => setRows(Number(e.target.value))}>
          <option value={3}>3 个</option><option value={4}>4 个</option>
        </select>
      </label>
      <div className="classic-lesson" key={step}>
        <h3>{title}</h3><p>{detail}</p>
      </div>
      <dl className="classic-values">
        <div><dt>明文</dt><dd>{message}</dd></div>
        <div><dt>圈数</dt><dd>12 ÷ {rows} = {turns}</dd></div>
        {opened ? <div><dt>密文</dt><dd className="classic-output" aria-label={step === 5 ? ciphertext : "第一圈 " + groups[0]}>{step === 5 ? strip : groups[0] + " …"}</dd></div> :
          <div><dt>首行格号</dt><dd>{firstLine}</dd></div>}
      </dl>
      <p className="classic-footnote">这是等距方格模型，古代器具的形制和用法仍有争议。</p>
    </div>
  </div>;
}

function lettersAround(index: number, count: number) {
  const first = Math.min(26 - count, Math.floor(index / count) * count);
  return Array.from({ length: count }, (_, i) => first + i);
}

export function Vigenere({ step }: SceneProps) {
  const [keyword, setKeyword] = useState("SUN");
  const trace = vigenereTrace("GARDEN", keyword);
  const index = Math.min(Math.max(step - 1, 0), trace.length - 1);
  const { letter, key, row, column, sum, remainder, output } = trace[index];
  const columns = lettersAround(column, 7);
  const rows = lettersAround(row, 5);
  const finished = step > trace.length;
  const title = step === 0 ? "把密钥写在明文下方" : finished ? "按顺序读出底行" : `用 ${key} 这一行查 ${letter}`;
  const detail = step === 0 ? `明文有 6 个字母。把密钥 ${keyword} 重复两次，每个明文字母就分到一个密钥字母。`
    : finished ? `六次查表的结果依次是 ${trace.map(item => item.output).join("、")}。每读一个明文字母，密钥也向前走一格。`
    : `沿 ${letter} 列向下、${key} 行向右，交点就是 ${output}。字母从 A 到 Z 编为 0 至 25。${sum >= 26 ? "相加满 26 就减去 26。" : "相加未满 26，直接查对应字母。"}`;
  return <div className="classic-scene">
    <figure className="classic-figure classic-square">
      <div className="classic-square-title">明文字母 →</div>
      <div className="classic-square-body">
        <div className="classic-square-side">密钥字母 ↓</div>
        <div className="classic-matrix">
          <table className="classic-tabula" aria-label="维吉尼亚方阵局部，行对应密钥，列对应明文">
            <thead><tr>
              <td aria-hidden="true">+</td>
              {columns.map(c => <th key={c} scope="col" data-hit={c === column}>{alphabet[c]}</th>)}
            </tr></thead>
            <tbody key={step + keyword}>{rows.map(r => <tr key={r}>
              <th scope="row" data-hit={r === row}>{alphabet[r]}</th>
              {columns.map((c, position) => <td key={c}
                style={{ animationDelay: 42 * (c === column ? r - rows[0] : position) + "ms" }}
                className={c === column && r === row && step > 0 ? "classic-hit"
                : c === column ? "classic-down" : r === row ? "classic-across" : undefined}>
                {alphabet[(r + c) % 26]}
              </td>)}
            </tr>)}</tbody>
          </table>
          {step > 0 && <span className="classic-cross" aria-hidden="true" style={{
            transform: `translate(${(column - columns[0] + 1) * 100}%, ${(row - rows[0] + 1) * 100}%)`,
          }} />}
        </div>
      </div>
      <figcaption>26 × 26 字母方阵的局部放大图</figcaption>
    </figure>
    <div className="classic-notes">
      <label className="classic-control">密钥
        <select value={keyword} onChange={event => setKeyword(event.target.value)}>
          {["SUN", "KEY", "INK"].map(key => <option key={key}>{key}</option>)}
        </select>
      </label>
      <div className="classic-lesson" key={step}>
        <h3>{title}</h3>
        <p>{detail}</p>
      </div>
      <p className="classic-sum">
        {step === 0 ? `${keyword}  ${keyword}` : finished ? trace.map(item => item.output).join("") :
          <>{column} + {row}{sum >= 26 && <> − 26</>} = {remainder} <strong>→ {output}</strong></>}
      </p>
      <table className="classic-ledger" aria-label="明文、重复密钥和逐字计算的密文">
        <tbody>
          {(["明文", "密钥", "密文"] as const).map((label, line) => <tr key={label}>
            <th scope="row">{label}</th>
            {trace.map((cell, i) => <td key={i} data-active={!finished && step > 0 && i === index}>
              {line === 0 ? cell.letter : line === 1 ? cell.key : i < step ?
                <span className="classic-reveal">{cell.output}</span> : "·"}
            </td>)}
          </tr>)}
        </tbody>
      </table>
    </div>
  </div>;
}

const center = 212;

function pin(position: number, radius: number) {
  const angle = position * Math.PI / 3;
  return {
    x: center + Math.sin(angle) * radius,
    y: center - Math.cos(angle) * radius,
  };
}

function radial(position: number, start: number, end: number) {
  const a = pin(position, start);
  const b = pin(position, end);
  return `M${a.x} ${a.y}L${b.x} ${b.y}`;
}

// Keep the wires on the annulus so none run under the output dial.
function wirePath(input: number, output: number) {
  const sweep = (output - input + 9) % 6 - 3;
  const segments = Array.from({ length: 25 }, (_, i) => {
    const t = i / 24;
    const p = pin(input + sweep * t, 107 - 17 * t);
    return `L${p.x} ${p.y}`;
  });
  const end = pin(output, 74);
  return radial(input, 125, 107) + segments.join("") + `L${end.x} ${end.y}`;
}

const wirePaths = wiring.map((exit, entry) => wirePath(entry, exit));

export function Rotor({ step }: SceneProps) {
  const [letter, setLetter] = useState("A");
  const clicks = step < 4 ? 0 : step === 6 ? 2 : 1;
  const trace = [0, 1, 2].map(turn => rotorTrace(letter, turn));
  const { turn, input, entry, exit, output, result } = trace[clicks];
  const connected = step !== 0 && step !== 4;
  const through = connected && step >= 2;
  const received = connected && step >= 3;
  const count = step < 3 ? 0 : step < 5 ? 1 : step - 3;
  const rotation = turn * 60;
  const lessons = [
    ["看清三层刻度", "外圈是输入，内圈是输出，字母 A 到 F 依次编号 0 到 5。中间带数字的圆环可以转动，环上的六根线随它一起转。"],
    [`按下外圈的 ${letter}`, `字母 ${letter} 的编号是 ${input}。此时转子还没有转动，外圈的 ${letter} 正对着转子上的 ${entry} 号入口。`],
    [`从 ${entry} 号走到 ${exit} 号`, `顺着高亮的接线往内走，${entry} 号入口通向 ${exit} 号出口。转子内部的接线关系是固定的。`],
    [`内圈的 ${result} 亮起`, `${exit} 号出口对着内圈的 ${result}。记下第一个输出字母，松开按键后转子准备转动。`],
    ["顺时针转过 60°", `外圈和内圈的字母留在原位。转子转动一格，${letter} 现在对着 ${entry} 号入口。编号减到 0 以下时，从 5 接着数。`],
    [`再按一次 ${letter}`, `用输入字母编号减去已转格数，找到入口。沿线找到出口，给它的编号加回已转格数，得到 ${result}。`],
    [`第三次按下 ${letter}`, `转子累计转了两格。连按三次 ${letter}，输出依次是 ${trace.map(item => item.result).join("、")}。编号满 6 时，从 0 接着数。`],
  ];
  const [title, detail] = lessons[step];
  return <div className="classic-scene">
    <figure className="classic-figure classic-machine">
      <svg viewBox="0 0 424 424" data-advancing={step === 6} role="img" aria-label={`六触点转子已顺时针转动 ${turn} 格。外圈 ${letter} 对应 ${entry} 号入口。${through ? `接线通到 ${exit} 号出口。` : ""}${received ? `输出 ${result}。` : ""}`}>
        <circle cx={center} cy={center} r="205" fill="#faf4e4" stroke="#766547" strokeWidth="1.5" />
        <circle cx={center} cy={center} r="201" fill="none" stroke="#988466" />
        {Array.from({ length: 60 }, (_, i) => <path key={i} d={radial(i / 10, 201, i % 5 ? 197 : 192)} stroke="#867458" strokeWidth={i % 5 ? 1 : 2} />)}
        {wiring.map((_, i) => <g key={i}>
          <circle {...circleAt(i + .5, 171)} r="5" fill="#e0d2af" stroke="#796646" />
          <path d={radial(i + .5, 167, 175)} stroke="#796646" strokeWidth="1.5" />
        </g>)}
        <g className="classic-wheel" style={{ transform: `rotate(${rotation}deg)` }}>
          <circle cx={center} cy={center} r="148" fill="#e9efe4" stroke="var(--accent)" strokeWidth="2" />
          <circle cx={center} cy={center} r="143" fill="none" stroke="#78927c" strokeWidth="4" strokeDasharray="2 6" />
          <circle cx={center} cy={center} r="99" fill="none" stroke="#cfdece" strokeWidth="37" />
          {wirePaths.map((d, i) => <g key={i}>
            <path d={d} fill="none" stroke="#e9efe4" strokeWidth="6" />
            <path d={d} fill="none" stroke="#738f7c" strokeWidth="2" />
          </g>)}
          {through && <path key={step + letter} className="classic-flow classic-wire" pathLength="1" d={wirePaths[entry]} />}
          {wiring.map((_, i) => <g key={i}>
            {[125, 74].map((radius, ring) => {
              const point = pin(i, radius);
              const lit = ring === 0 ? connected && i === entry : through && i === exit;
              return <g key={radius}>
                <circle cx={point.x} cy={point.y} r="14" fill={lit ? "var(--rust)" : "#fffdf5"} stroke={lit ? "var(--rust)" : "#567561"} strokeWidth="1.4" />
                <text {...point} className="classic-pin" fill={lit ? "#fff" : "var(--accent)"}
                  style={{ transformOrigin: `${point.x}px ${point.y}px`, transform: `rotate(${-rotation}deg)` }}>{i}</text>
              </g>;
            })}
          </g>)}
        </g>
        <circle cx={center} cy={center} r="55" fill="#fffaf0" stroke="#766547" strokeWidth="1.5" />
        <circle cx={center} cy={center} r="12" fill="#edd9ae" stroke="#766547" strokeWidth="1.5" />
        <path d="M205 219L219 205" stroke="#766547" strokeWidth="2" />
        {connected && <path d={radial(input, 157, 139)} className="classic-wire" />}
        {received && <path d={radial(output, 60, 51)} className="classic-wire" />}
        {Array.from(rotorLetters, (char, i) => <g key={char}>
          {connected && i === input && <circle {...circleAt(i, 174)} r="18" fill="var(--accent)" />}
          <text {...pin(i, 174)} className="classic-outer" fill={connected && i === input ? "#fff" : "var(--ink)"}>{char}</text>
          {received && i === output && <circle key={step} className="classic-lamp" {...circleAt(i, 37)} r="15" fill="var(--rust)" />}
          <text {...pin(i, 37)} className="classic-inner" fill={received && i === output ? "#fff" : "var(--ink)"}>{char}</text>
        </g>)}
      </svg>
      <figcaption>外圈输入 → 转子接线 → 内圈输出</figcaption>
    </figure>
    <div className="classic-notes">
      <label className="classic-control">输入字母
        <select aria-label="输入字母" value={letter} onChange={event => setLetter(event.target.value)}>
          {Array.from(rotorLetters, char => <option key={char}>{char}</option>)}
        </select>
        <span>已转 {turn} 格</span>
      </label>
      <div className="classic-lesson" key={step}><h3>{title}</h3><p>{detail}</p></div>
      <dl className="classic-values classic-rotor-values">
        <div><dt>入口</dt><dd>{step > 0 ? `${input} − ${turn}${input < turn ? " + 6" : ""} = ${entry}` : "—"}</dd></div>
        <div><dt>接线</dt><dd>{through ? `${entry} → ${exit}` : "—"}</dd></div>
        <div><dt>出口</dt><dd>{received ? `${exit} + ${turn}${exit + turn >= 6 ? " − 6" : ""} = ${output} → ${result}` : "—"}</dd></div>
        <div><dt>记录</dt><dd>{letter.repeat(3)} → <span className="classic-output">{trace.map((item, i) => i < count ? item.result : "·").join("")}</span></dd></div>
      </dl>
      <p className="classic-footnote">六触点单转子模型，每次输出后转一格。</p>
    </div>
  </div>;
}

function circleAt(position: number, radius: number) {
  const { x, y } = pin(position, radius);
  return { cx: x, cy: y };
}
