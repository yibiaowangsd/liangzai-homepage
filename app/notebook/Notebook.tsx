"use client";

import { useEffect, useRef, useState } from "react";
import { compactTerm, queryTerms } from "../research/query";
import { asMarkdown, blank, limits, newId, maxBytes, mergeNotes, parseNotes, serialize, statuses, type Note, type Status } from "./model";
import { changeNotes, useNotes } from "./storage";

const examples = [
  { title: "怎样分开测量 TLCP 建连和握手耗时？", next: "固定软硬件环境和认证方式，分别记录 TCP 建连、证书加载与握手耗时。", href: "/research/tlcp-benchmark" },
  { title: "两端都支持混合组，实际协商了哪一组？", next: "对照首包的密钥份额、服务端选组策略和最终 ServerHello。", href: "/research/smtp-starttls-hybrid-offer" },
];

function download(notes: Note[], extension: "md" | "json") {
  const content = extension === "md" ? asMarkdown(notes) : serialize(notes);
  const blob = new Blob([content], { type: extension === "md" ? "text/markdown;charset=utf-8" : "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "研究手记-" + new Date().toISOString().slice(0, 10) + "." + extension;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}

export default function Notebook() {
  const { notes, error } = useNotes();
  const [draft, setDraft] = useState(blank);
  const [editing, setEditing] = useState<Note | null>(null);
  const [status, setStatus] = useState<Status | "">("");
  const [query, setQuery] = useState("");
  const [feedback, setFeedback] = useState("");
  const [storageNotice, setStorageNotice] = useState("");
  const question = useRef<HTMLInputElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const jumped = useRef(false);
  const original = editing || blank;
  const dirty = (Object.keys(blank) as (keyof typeof blank)[]).some(key => draft[key] !== original[key]);
  const terms = queryTerms(query);
  const visible = notes.filter(note => {
    if (status && note.status !== status) return false;
    const text = compactTerm([note.title, note.evidence, note.next, note.href].join(" "));
    return terms.every(term => text.includes(term));
  }).sort((a, b) => b.updated.localeCompare(a.updated));

  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) { event.preventDefault(); }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    if (jumped.current || !notes.length || !location.hash.startsWith("#note-")) return;
    document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: "nearest" });
    jumped.current = true;
  }, [notes]);

  function edit(note: Note | null, preset?: typeof examples[number]) {
    if (dirty && !confirm("放弃尚未保存的修改？")) return;
    setEditing(note);
    setDraft(note || { ...blank, ...preset });
    setFeedback("");
    question.current?.focus();
  }
  function reset() {
    setEditing(null);
    setDraft(blank);
    setQuery("");
    setStatus("");
  }
  function save() {
    if (!draft.title.trim()) { setFeedback("请先写下一个问题。"); question.current?.focus(); return; }
    let conflict = false;
    const failure = changeNotes(items => {
      if (editing && !items.some(item => item.id === editing.id && item.updated === editing.updated)) {
        conflict = true;
        return items;
      }
      const value = { ...draft, title: draft.title.trim(), id: editing?.id || newId(), updated: new Date().toISOString() };
      return [value, ...items.filter(item => item.id !== value.id)];
    });
    if (failure) { setFeedback(failure); return; }
    if (conflict) {
      setEditing(null);
      setFeedback("原记录已在其他页面更改或删除。再次保存可另存为新手记。");
      return;
    }
    reset();
    setFeedback("已保存在当前浏览器。");
    setStorageNotice("");
  }
  function remove(note: Note) {
    if (!confirm("确定删除「" + note.title + "」及其中的记录？")) return;
    let conflict = false;
    const failure = changeNotes(items => {
      if (items.some(item => item.id === note.id && item.updated !== note.updated)) {
        conflict = true;
        return items;
      }
      return items.filter(item => item.id !== note.id);
    });
    if (conflict) { setFeedback("记录已在其他页面更改，请核对后再删除。"); return; }
    if (!failure && editing?.id === note.id) reset();
    setFeedback(failure || "已删除手记。");
  }
  async function restore(source: File) {
    try {
      if (source.size > maxBytes) { setStorageNotice("备份不能超过 4 MB。"); return; }
      const backup = parseNotes(await source.text());
      let count = 0;
      const failure = changeNotes(items => {
        const merged = mergeNotes(items, backup);
        count = merged.length - items.length;
        return merged;
      });
      setStorageNotice(failure || ("新增 " + count + " 条，跳过 " + (backup.length - count) + " 条同编号记录。"));
    } catch { setStorageNotice("无法读取本页导出的 JSON 备份，请检查文件。原有手记已保留。"); }
  }

  return <div className="book-grid">
      <section className="book-editor" aria-labelledby="editor-heading">
        <div className="book-row">
          <h2 id="editor-heading">{editing ? "编辑手记" : "写手记"}</h2>
          {notes.length > 0 && <a className="book-jump" href="#records-heading">我的记录（{notes.length}）↓</a>}
        </div>
        <p className="book-tip">手记仅保存在当前浏览器，未经加密。请勿写入密钥或内部资料。</p>
        {error && <p role="alert">{error}</p>}
        <form autoComplete="off" spellCheck={false} onSubmit={event => { event.preventDefault(); save(); }}>
          <label>问题<input ref={question} value={draft.title} maxLength={limits.title} required placeholder="写下要查证的问题"
            onChange={event => { setDraft({ ...draft, title: event.target.value }); setFeedback(""); }} /></label>
          <label>判断与证据<textarea rows={4} value={draft.evidence} maxLength={limits.evidence} placeholder="记录观察结果、测试版本或出处"
            onChange={event => setDraft({ ...draft, evidence: event.target.value })} /></label>
          <label>下一步<textarea rows={2} value={draft.next} maxLength={limits.next} placeholder="下次要复核的细节"
            onChange={event => setDraft({ ...draft, next: event.target.value })} /></label>
          <div className="book-row">
            <select aria-label="手记状态" value={draft.status} onChange={event => setDraft({ ...draft, status: event.target.value as Status })}>
              {statuses.map(value => <option key={value}>{value}</option>)}
            </select>
            <button className="book-primary" type="submit" disabled={!!error}>{editing ? "保存修改" : "保存手记"}</button>
            {(editing || dirty) && <button type="button" onClick={() => edit(null)}>取消</button>}
          </div>
        </form>
        <p role="status">{feedback}</p>
      </section>
      <section className="book-list" aria-labelledby="records-heading">
        <div className="book-row">
          <h2 id="records-heading">我的记录 <small>{notes.length}</small></h2>
          {notes.length > 2 && <a href="#backup">备份与迁移</a>}
        </div>
        {notes.length ? <>
          <div className="book-search">
            <input type="search" value={query} onChange={event => setQuery(event.target.value)} maxLength={100} aria-label="搜索手记" placeholder="搜索问题、证据和下一步" />
            <select value={status} aria-label="筛选手记状态" onChange={event => setStatus(event.target.value as Status | "")}>
              <option value="">全部状态</option>
              {statuses.map(value => <option key={value}>{value}</option>)}
            </select>
          </div>
          {!visible.length && <p className="book-tip">没有匹配的记录。<button onClick={() => { setStatus(""); setQuery(""); }}>清除筛选</button></p>}
          {visible.map(note => <article id={"note-" + note.id} key={note.id}>
            <div className="book-row">
              <time dateTime={note.updated}>{new Date(note.updated).toLocaleDateString("zh-CN")}</time>
              <span>{note.status}</span>
            </div>
            <h3>{note.title}</h3>
            {note.evidence && <p>{note.evidence}</p>}
            {note.next && <p><strong>下一步</strong> {note.next}</p>}
            <div className="book-row">
              {note.href && <a href={note.href}>查看来源</a>}
              <button onClick={() => edit(note)}>编辑</button>
              <button className="book-delete" onClick={() => remove(note)}>删除</button>
            </div>
          </article>)}
        </> : <div className="book-empty">
          <p>读文章时点「加入手记」，或选一个问题起草。</p>
          {examples.map(item => <div key={item.href}>
            <h3><a href={item.href}>{item.title}</a></h3>
            <button onClick={() => edit(null, item)}>用此题起草</button>
          </div>)}
        </div>}
        <section id="backup" className="book-backup" aria-label="本地备份">
          <h3>备份与迁移</h3>
          <p className="book-tip">清除网站数据前，请先备份全部手记。恢复 JSON 时，编号相同的记录以本机为准。</p>
          <div className="book-row">
            <button onClick={() => download(notes, "json")} disabled={!notes.length}>备份 JSON</button>
            <button onClick={() => file.current?.click()} disabled={!!error}>恢复备份</button>
            <button onClick={() => download(visible, "md")} disabled={!visible.length}>导出{status || query ? "筛选结果" : "全部"} Markdown</button>
            <input type="file" hidden ref={file} accept="application/json,.json" aria-label="选择备份文件" onChange={event => {
              const source = event.target.files?.[0];
              event.target.value = "";
              if (source) void restore(source);
            }} />
          </div>
          <p role="status">{storageNotice}</p>
        </section>
      </section>
  </div>;
}
