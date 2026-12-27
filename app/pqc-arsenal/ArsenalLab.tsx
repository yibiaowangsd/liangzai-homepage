"use client";

import Link from "next/link";
import { useState } from "react";
import { algorithms, getSelection, selectionQuery, type Algorithm, type Step } from "./catalog";

const bytes = new Intl.NumberFormat("en-US");
const normalize = (text: string) => text.normalize("NFKC").toLowerCase().replace(/[\s_‐‑–—-]+/gu, "");
type Selection = ReturnType<typeof getSelection>;

function matchAlgorithm(item: Algorithm, query: string) {
  return [item.name, item.standard, item.role, item.principle, item.use, item.overview,
    ...item.parameters.flatMap(row => item.id === "slh-dsa"
      ? [item.name + row.variant, "SLH-DSA-SHA2-" + row.variant, "SLH-DSA-SHAKE-" + row.variant]
      : [item.name + row.variant]),
  ].some(text => normalize(text).includes(query));
}

function Procedure({ steps }: { steps: Step[] }) {
  const [index, setIndex] = useState(0);
  const current = steps[index];
  return (
    <>
      <div className="guide-steps" role="group" aria-label="选择流程步骤">
        {steps.map((step, position) => (
          <button type="button" key={step.title} aria-pressed={position === index} onClick={() => setIndex(position)}>
            <span>{position + 1}</span>{step.title}
          </button>
        ))}
      </div>
      <div className="guide-explanation" aria-live="polite">
        <code>{current.formula}</code>
        <p>{current.detail}</p>
      </div>
    </>
  );
}

function ByteSize({ size, maximum }: { size: number; maximum: number }) {
  return <td>
    <span className="guide-size">
      <span className="guide-scale" aria-hidden="true"><span style={{ width: `${100 * size / maximum}%` }} /></span>
      <span>{bytes.format(size)}</span>
    </span>
  </td>;
}

function Parameters({ selection, onChange }: { selection: Selection; onChange: (value: Selection) => void }) {
  const { item, selected, hash } = selection;
  // Both byte columns share a scale so public keys and outputs can be compared directly.
  const maximum = Math.max(...item.parameters.flatMap(row => [row.publicKey, row.output]));
  const falcon = item.id === "fn-dsa";
  const hashBased = item.id === "slh-dsa";
  const prefix = falcon ? "Falcon" : hashBased ? `SLH-DSA-${hash.toUpperCase()}` : item.name;
  const selectedName = `${prefix}-${selected.variant}`;
  return (
    <section className="guide-parameters" aria-labelledby="parameter-title">
      <div className="guide-line">
        <h3 id="parameter-title">{falcon ? "Falcon 参数参考" : "参数对照"}</h3>
        {hashBased && (
          <label className="guide-hash">
            哈希函数
            <select value={hash} onChange={event => onChange(getSelection(item.id, selected.variant, event.target.value))}>
              <option value="sha2">SHA2</option>
              <option value="shake">SHAKE</option>
            </select>
          </label>
        )}
      </div>
      <table aria-labelledby="parameter-title">
        <thead>
          <tr>
            <th scope="col">参数集</th>
            <th scope="col">NIST 类别</th>
            <th scope="col">公钥 <span>(B)</span></th>
            <th scope="col">{item.id === "ml-kem" ? "密文" : "签名"} <span>(B)</span></th>
          </tr>
        </thead>
        <tbody>
          {item.parameters.map(row => {
            const name = `${prefix}-${row.variant}`;
            return (
              <tr key={row.variant} data-selected={!falcon && selected === row || undefined}>
                <th scope="row">
                  {falcon ? name :
                    <label>
                      <input type="radio" name="parameter" aria-label={name} checked={selected === row}
                        onChange={() => onChange({ ...selection, selected: row })} />
                      <span><span className="guide-prefix">{prefix}-</span>{row.variant}</span>
                    </label>}
                </th>
                <td>{row.category}</td>
                <ByteSize size={row.publicKey} maximum={maximum} />
                <ByteSize size={row.output} maximum={maximum} />
              </tr>
            );
          })}
        </tbody>
      </table>
      {hashBased && <p className="guide-note">同一类别下，s 表示签名较短，f 表示签名速度较快。SHA2 和 SHAKE 两组参数的字节数相同。</p>}
      {falcon
        ? <p className="guide-note">数据来自 <a href="https://falcon-sign.info/">Falcon 参考实现</a>，供估算传输量使用。FN-DSA 仅提供原理参考，未接入本地运行。</p>
        : <div className="guide-actions">
          <a className="guide-run" href={`/pqc-practice/index.html?${selectionQuery(selection)}`}>
            在实验室打开 {selectedName}
          </a>
          {selectedName === "ML-DSA-65" &&
            <Link href="/naiwa-certificate?profile=pq">用 ML-DSA-65 申请证书</Link>}
        </div>}
    </section>
  );
}

function Lattice() {
  const [noise, setNoise] = useState(2);
  return (
    <div className="guide-lattice">
      <svg viewBox="0 0 240 140" role="img" aria-label={`二维格点与带误差样本，示意幅度 ${noise}`}>
        {Array.from({ length: 45 }, (_, i) => {
          const x = 16 + (i % 9) * 26;
          const y = 18 + Math.floor(i / 9) * 26;
          const dx = (i * 13 % 17 - 8) * noise / 4;
          const dy = (i * 11 % 19 - 9) * noise / 4;
          return <g key={i}>
            <circle cx={x} cy={y} r={3.5} stroke="currentColor" fill="none" />
            <circle cx={x + dx} cy={y + dy} r={2.5} fill="var(--accent)" />
          </g>;
        })}
      </svg>
      <div>
        <code>t = A·s + e mod q</code>
        <p>当误差 e 为零且方程组满秩时，可以通过消元求出 s。加入小误差后，公开样本偏离原来的位置。图中空心圆代表原始位置，实心点代表加入误差的样本。</p>
        <label htmlFor="noise-level">误差幅度（二维示意）<span>{noise}</span></label>
        <input id="noise-level" type="range" min="0" max="5" value={noise} onChange={event => setNoise(Number(event.target.value))} />
      </div>
    </div>
  );
}

const classical = {
  RSA: "RSA 公开模数 n = p·q。若能将 n 分解为素因子，就可以从公钥计算出相应的解密指数。",
  ECC: "椭圆曲线公钥满足 Q = [k]P。若能高效求解椭圆曲线离散对数，就可以根据 P 和 Q 恢复私有标量 k。",
};

function Background() {
  const [system, setSystem] = useState<keyof typeof classical>("RSA");
  return (
    <section className="guide-background" aria-labelledby="background-title">
      <h2 id="background-title">延伸阅读</h2>
      <details id="break">
        <summary>量子计算与公钥密码</summary>
        <p>在足够大、具有容错能力的量子计算机上，<a href="https://arxiv.org/abs/quant-ph/9508027">Shor 算法</a>能以多项式时间解决整数分解和离散对数问题。这两类问题分别关系到 RSA 和椭圆曲线密码的安全性。</p>
        <div className="guide-systems" role="group" aria-label="选择公钥系统">
          {(["RSA", "ECC"] as const).map(name => (
            <button key={name} type="button" aria-pressed={system === name} onClick={() => setSystem(name)}>{name}</button>
          ))}
        </div>
        <p aria-live="polite">{classical[system]}</p>
      </details>
      <details id="math">
        <summary>带误差的线性关系</summary>
        <Lattice />
      </details>
      <details id="loadout">
        <summary>从算法参数到协议开销</summary>
        <p>以 ML-KEM-768 为例，封装公钥和密文各传输一次共需 2,272 字节。若还要发送 ML-DSA-65 签名，单次签名再增加 3,309 字节。评估实际握手时，还需计入协议头、证书链、经典算法数据及分片开销。</p>
        <nav aria-label="工程资料">
          <Link href="/tracking/algorithms">标准资料</Link>
          <Link href="/tracking/performance">性能评估</Link>
          <Link href="/research">深度研究</Link>
        </nav>
      </details>
    </section>
  );
}

export default function ArsenalLab({ algorithm, variant, hash }: { algorithm?: string; variant?: string; hash?: string }) {
  const [selection, setSelection] = useState(() => getSelection(algorithm, variant, hash));
  const [catalogQuery, setCatalogQuery] = useState("");
  const query = normalize(catalogQuery);
  const { item: current } = selection;
  const visible = algorithms.filter(item => matchAlgorithm(item, query));

  function apply(value: Selection) {
    setSelection(value);
    // A bookmark should restore the visible variant without recording each radio press in Back history.
    window.history.replaceState(window.history.state, "", `?${selectionQuery(value)}#weapons`);
  }

  function choiceFor(item: Algorithm) {
    if (!query) return item === current ? selection : getSelection(item.id);
    const row = item.parameters.find(row => query.includes(row.variant));
    const hash = query.includes("shake") ? "shake" : query.includes("sha2") ? "sha2" : selection.hash;
    return getSelection(item.id, row?.variant ?? (item === current ? selection.selected.variant : undefined), hash);
  }

  return (
    <div className="guide-body" id="weapons">
      <aside className="algorithm-directory" aria-label="算法目录">
        <h2>算法目录</h2>
        <input type="search" value={catalogQuery} aria-label="查找算法" placeholder="算法名、用途或标准号"
          onChange={event => setCatalogQuery(event.target.value)} />
        <div className="algorithm-directory-grid">
          {visible.map(item => {
            const value = choiceFor(item);
            return <article key={item.id} data-current={item === current || undefined}>
              <button id={`algorithm-${item.id}`} type="button" aria-pressed={item === current}
                aria-controls="algorithm-panel" onClick={() => {
                  apply(value);
                  // Bring the parameter table back into view after using the sticky index.
                  const panel = document.getElementById("algorithm-panel");
                  if (panel && panel.getBoundingClientRect().top < 0) panel.scrollIntoView({ block: "start" });
                }}>
                <strong>{item.name}</strong>
                <span>{item.role}</span>
              </button>
              {item.id !== "fn-dsa" && <a aria-label={`进入实验室选择 ${item.name}`}
                href={`/pqc-practice/index.html?${selectionQuery(value)}`}>实验</a>}
            </article>;
          })}
        </div>
        {!visible.length && <p role="status">没有匹配的算法。可按用途（如“签名”）或标准号（如“FIPS 203”）查找。</p>}
      </aside>
      <div className="guide-content">
        <article id="algorithm-panel" aria-labelledby="algorithm-title">
          <div className="guide-line">
            <h2 id="algorithm-title">{current.name}</h2>
            <a href={current.source}>{current.standard}<span aria-hidden="true"> ↗</span></a>
          </div>
          <p className="guide-overview">{current.overview}</p>
          <Parameters selection={selection} onChange={apply} />
          <section className="guide-principle">
            <h3>工作原理</h3>
            <p>{current.principle}</p>
            <Procedure key={current.id} steps={current.flow} />
            <details>
              <summary>工程应用与实现检查</summary>
              <p>{current.use}</p>
              <ul>{current.notes.map(note => <li key={note}>{note}</li>)}</ul>
              <p className="guide-note">流程中的公式省略了编码、域分离和部分常量。实现细节见 <a href={current.source}>{current.standard}</a>。</p>
            </details>
          </section>
        </article>
        <Background />
      </div>
    </div>
  );
}
