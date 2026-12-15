"use client";

import { useState } from "react";
import { blank, newId } from "../../notebook/model";
import { changeNotes, useNotes } from "../../notebook/storage";

// Store only the chosen conditions and derived figures. The original CSV and
// sample series never go into local storage, links or requests.
export default function RecordResult({ title, evidence }: { title: string; evidence: string }) {
  const { notes } = useNotes();
  const [error, setError] = useState("");
  const href = "/research/tlcp-benchmark#method";
  const match = (note: typeof notes[number]) =>
    note.href === href && note.title === title && note.evidence === evidence;
  const saved = notes.find(match);
  function save() {
    setError(changeNotes(items => items.some(match) ? items : [{
      ...blank, title, evidence, href, id: newId(), updated: new Date().toISOString(),
      next: "补充两端实现版本、证书链、网络条件和实际协商结果，再复核时延差异。",
    }, ...items]));
  }
  return <div className="tlcp-record">
    {saved ? <a href={"/notebook#note-" + saved.id}>查看已保存的统计</a> :
      <button type="button" onClick={save}>将统计结果存入研究手记</button>}
    <p className="tlcp-hint" role="status">{error || "仅在本机明文保存测试条件和统计值，不保存原始样本。"}</p>
  </div>;
}
