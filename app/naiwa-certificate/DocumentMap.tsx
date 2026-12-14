"use client";

import { useId, useRef, useState, type ReactNode } from "react";

export type DocumentField = {
  label: string;
  path: string;
  value: string;
  help: string;
  preview?: string;
  hex?: string;
};

type Props<K extends string> = {
  label: string;
  kind: "certificate" | "request";
  fields: Record<K, DocumentField>;
  children: (spot: (key: K, className?: string) => ReactNode) => ReactNode;
};

export default function DocumentMap<K extends string>({ label, kind, fields, children }: Props<K>) {
  const keys = Object.keys(fields) as K[];
  const [index, setIndex] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const field = fields[keys[index]];
  function spot(key: K, className = "") {
    const item = fields[key];
    return <button className={"nc-spot " + className} type="button" aria-haspopup="dialog"
      aria-label={"查看" + item.label} onClick={() => { setIndex(keys.indexOf(key)); dialog.current?.showModal(); }}>
      <span>{item.label}</span><strong>{item.preview || item.value}</strong>
    </button>;
  }
  return <>
    <figure className={"nc-doc nc-doc-" + kind} aria-label={label}>{children(spot)}</figure>
    <dialog className="nc-magnifier" ref={dialog} aria-labelledby={title}
      onKeyDown={event => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          setIndex(i => Math.max(0, Math.min(keys.length - 1, i + (event.key === "ArrowRight" ? 1 : -1))));
        }
      }}>
      <div className="nc-magnifier-bar"><span>{label} · {index + 1} / {keys.length}</span>
        <button type="button" onClick={() => dialog.current?.close()} aria-label="关闭字段讲解">关闭 ×</button></div>
      <div className="nc-magnifier-body" aria-live="polite" aria-atomic="true" key={keys[index]}>
        <h2 id={title}>{field.label}</h2><code>{field.path}</code>
        <output>{field.value}</output>
        <div className="nc-field-guide"><img alt="" width="43" height="55" src="/assets/characters-v2/arsenal-liangzai-clean.webp" />
          <p><b>小量仔</b>{field.help}</p></div>
        {field.hex && <details><summary>展开完整十六进制值</summary><pre>{field.hex}</pre></details>}
      </div>
      <div className="nc-magnifier-foot"><button type="button" disabled={index === 0} onClick={() => setIndex(index - 1)}>上一项</button>
        {index + 1 < keys.length ? <button type="button" onClick={() => setIndex(index + 1)}>下一项 →</button>
          : <button type="button" onClick={() => dialog.current?.close()}>返回全图</button>}</div>
    </dialog>
  </>;
}
