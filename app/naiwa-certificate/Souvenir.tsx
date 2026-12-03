"use client";

import { useState, useEffect } from "react";
import { familyMembers } from "../milk/family-members";
import CertificatePaper from "./CertificatePaper";
import { editions, issueCertificate, type Edition, type Issue } from "./editions";
import { certificatePng } from "./export-png";
const witnesses = familyMembers.filter(person => person.id !== "naiwa");
function DownloadCertificate({ paper, issue }: { paper: SVGSVGElement; issue: Issue }) {
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | undefined;
    certificatePng(paper, controller.signal).then(blob => {
      if (controller.signal.aborted) return;
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [paper, attempt]);
  if (failed) return <>
    <p role="alert" className="nc-error">图片生成失败，请再试一次。</p>
    <button type="button" className="nc-action" onClick={() => { setFailed(false); setAttempt(n => n + 1); }}>重新生成图片</button>
  </>;
  return url
    ? <a className="nc-action" href={url} download={`奶蛙证书-${issue.serial}.png`}>下载证书 PNG <span aria-hidden="true">↓</span></a>
    : <button className="nc-action" type="button" disabled>正在生成图片…</button>;
}


export default function Souvenir({ initialName }: { initialName: string }) {
  const [name, setName] = useState(initialName);
  const [edition, setEdition] = useState<Edition>(editions[0]);
  const [witness, setWitness] = useState(witnesses[0]);
  const [issue, setIssue] = useState<Issue | null>(null);
  const [paper, setPaper] = useState<SVGSVGElement | null>(null);
  return <div className="nc-workspace">
    <div className="nc-board"><div className="nc-board-top"><h2>奶蛙纪念证预览</h2></div><div className="nc-sheet">
      <CertificatePaper paperRef={setPaper} name={name.trim()} edition={edition} witness={witness} issue={issue} /></div></div>
    <form className="nc-form" onSubmit={e => { e.preventDefault(); setIssue(issueCertificate()); }}>
      <label className="nc-field">纪念证题名<input required maxLength={20} value={name} onChange={e => { setName(e.target.value); setIssue(null); }} /></label>
      <fieldset className="nc-editions"><legend>选择称号邮票</legend>{editions.map(item => <label key={item.pose} className="nc-edition">
        <input type="radio" checked={edition === item} onChange={() => { setEdition(item); setIssue(null); }} />
        <span className="nc-mini-stamp" style={{ backgroundColor: item.color }}><img src={'/assets/naiwa/'+item.pose+'.webp'} alt="" /></span>{item.title}</label>)}</fieldset>
      <label className="nc-field nc-mode">奶家见证人<select value={witness.id} onChange={e => { setWitness(witnesses.find(w => w.id === e.target.value)!); setIssue(null); }}>
        {witnesses.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
      {issue && paper ? <DownloadCertificate key={issue.serial} issue={issue} paper={paper} /> : <button className="nc-action" disabled={!name.trim()}>盖纪念章</button>}
    </form></div>;
}
