"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { familyMembers } from "../milk/family-members";
import CertificatePaper from "./CertificatePaper";
import { editions, issueCertificate, type Edition, type Issue } from "./editions";
import { certificatePng } from "./export-png";

const witnesses = familyMembers.filter(member => member.id !== "naiwa");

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

export default function CertificateDesk() {
  const [name, setName] = useState("");
  const [edition, setEdition] = useState<Edition>(editions[0]);
  const [witness, setWitness] = useState(witnesses[0]);
  const [signed, setSigned] = useState<{ issue: Issue; paper: SVGSVGElement } | null>(null);
  const paperRef = useRef<SVGSVGElement>(null);

  function sign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || !paperRef.current || signed) return;
    setSigned({ issue: issueCertificate(), paper: paperRef.current });
  }

  return <main className="nc-desk" id="main-content">
    <div className="nc-wrap">
      <header className="nc-header">
        <div>
          <p className="nc-postmark"><i aria-hidden="true" /> NAIWA POST</p>
          <h1>奶蛙证书签发处</h1>
          <p className="nc-intro">写下名字，挑一枚奶蛙邮票，请奶家人见证这一刻。</p>
        </div>
        <div aria-hidden="true" className="nc-mail">
          <span className="nc-mail-lines" />
          <div className="nc-envelope"><img src="/assets/naiwa/mail.webp" width="760" height="1140" alt="" /></div>
        </div>
      </header>

      <div className="nc-workspace">
        <section className="nc-board" aria-labelledby="nc-preview-title">
          <div className="nc-board-top"><h2 id="nc-preview-title">证书预览</h2><span data-signed={!!signed}><i />{signed ? "已盖章" : "待签发"}</span></div>
          <div className="nc-sheet"><CertificatePaper paperRef={paperRef} name={name.trim()} edition={edition} witness={witness} issue={signed?.issue || null} /></div>
        </section>

        <form className="nc-form" onSubmit={sign}>
          <h2>填写签发单</h2>
          <div className="nc-field">
            <label htmlFor="nc-name">证书颁给谁</label>
            <input id="nc-name" value={name} placeholder="填写名字或昵称" required maxLength={20} pattern={".*\\S.*"}
              onInvalid={event => event.currentTarget.setCustomValidity("请填写名字或昵称。")}
              onChange={event => { event.currentTarget.setCustomValidity(""); setSigned(null); setName(event.target.value); }} />
          </div>
          <fieldset className="nc-editions">
            <legend>选择称号邮票</legend>
            {editions.map(item => <label key={item.pose} className="nc-edition">
              <input type="radio" name="edition" checked={edition === item} onChange={() => { setSigned(null); setEdition(item); }} />
              <span className="nc-mini-stamp" style={{ backgroundColor: item.color }}><img src={`/assets/naiwa/${item.pose}.webp`} alt="" width="760" height="1140" /></span>
              <span>{item.title}</span><i aria-hidden="true" />
            </label>)}
          </fieldset>
          <p className="nc-choice">见证人 <strong>{witness.name}</strong><a href="#nc-witness-title">更换</a></p>
          {signed
            ? <DownloadCertificate key={signed.issue.serial} paper={signed.paper} issue={signed.issue} />
            : <button type="submit" className="nc-action">请奶蛙盖章签发 <span aria-hidden="true">→</span></button>}
          <p className="nc-note" role="status">{signed ? "已签发。修改名字、邮票或见证人可重新签发。" : "签发后可下载高清 PNG，在本机生成。"}</p>
        </form>

        <fieldset className="nc-witnesses">
          <legend id="nc-witness-title" tabIndex={-1}>邀请一位奶家见证人</legend>
          <div className="nc-gallery">
            {witnesses.map(member => <label key={member.id} className="nc-witness">
              <input type="radio" name="witness" checked={witness.id === member.id} onChange={() => { setSigned(null); setWitness(member); }} />
              <span className="nc-photo"><img src={member.image} width={member.width} height={member.height} alt="" /><b aria-hidden="true">✓</b></span>
              <span>{member.name}</span>
            </label>)}
          </div>
        </fieldset>
      </div>
    </div>
  </main>;
}
