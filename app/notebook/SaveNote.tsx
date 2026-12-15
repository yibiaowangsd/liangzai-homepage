"use client";

import { useState } from "react";
import { blank, limits, newId } from "./model";
import { changeNotes, useNotes } from "./storage";
import "./save-note.css";

export default function SaveNote({ href, title }: { href: string; title: string }) {
  const { notes, error } = useNotes();
  const [notice, setNotice] = useState("");
  const saved = notes.find(note => note.href === href);
  function save() {
    setNotice(changeNotes(items => items.some(note => note.href === href) ? items : [{
      ...blank, href, title: title.replace(/\s+/g, " ").trim().slice(0, limits.title),
      id: newId(), updated: new Date().toISOString(),
    }, ...items]));
  }
  return <span className="save-note" aria-live="polite">
    {saved ? <a href={"/notebook#note-" + saved.id}>查看手记</a> :
      <button type="button" title="仅保存在当前浏览器" onClick={save}>加入手记</button>}
    {notice && <small>{error || notice}</small>}
  </span>;
}
