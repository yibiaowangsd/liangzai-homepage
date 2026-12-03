"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { familyMembers } from "../milk/family-members";
import CertificateTour, { ModeOptions } from "./CertificateTour";
import CredentialDownloads from "./CredentialDownloads";
import type { LocalIssuers } from "./local-pki";
import type { Credential, IssueMode, Profile } from "./pki-types";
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
  const [mode, setMode] = useState<IssueMode>("both");
  const [signed, setSigned] = useState<{ issue: Issue; paper: SVGSVGElement; credentials: Credential[] } | null>(null);
  const [step, setStep] = useState(0);
  const [guideProfile, setGuideProfile] = useState<Profile>("classic");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const paperRef = useRef<SVGSVGElement>(null);
  const issuers = useRef<LocalIssuers | null>(null);
  const inFlight = useRef<AbortController | null>(null);

  useEffect(() => () => {
    inFlight.current?.abort();
    issuers.current?.close();
    issuers.current = null;
  }, []);

  function edit() { setSigned(null); setError(""); }

  function changeName(value: string) { edit(); setName(value); }
  function changeMode(value: IssueMode) { edit(); setMode(value); }
  function openFields(profile: Profile) {
    setStep(1);
    setGuideProfile(profile);
    const guide = document.querySelector<HTMLDetailsElement>("#nc-tour");
    if (guide) {
      guide.open = true;
      guide.querySelector("summary")?.focus();
      guide.scrollIntoView({ block: "start" });
    }
  }

  async function sign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const guided = (event.nativeEvent as SubmitEvent).submitter?.id === "nc-tour-sign";
    const paper = paperRef.current;
    if (!name.trim() || !paper || signed || inFlight.current) return;
    const task = new AbortController();
    inFlight.current = task;
    setBusy(true);
    setError("");
    try {
      const issue = issueCertificate();
      const credentials: Credential[] = [];
      if (mode !== "picture") {
        const { LocalIssuers } = await import("./local-pki");
        task.signal.throwIfAborted();
        const ca = issuers.current ??= new LocalIssuers();
        const selected: Profile[] = mode === "both" ? ["classic", "pq"] : [mode];
        for (const profile of selected) {
          credentials.push(await ca.issue(profile, name.trim(), issue.serial.slice(3)));
          task.signal.throwIfAborted();
        }
      }
      setSigned({ issue, paper, credentials });
      if (guided) setStep(3);
    } catch {
      if (!task.signal.aborted) setError("签发未完成，请重试。也可以切换签发类型。");
    } finally {
      inFlight.current = null;
      if (!task.signal.aborted) setBusy(false);
    }
  }

  return <main className="nc-desk" id="main-content">
    <div className="nc-wrap">
      <header className="nc-header">
        <div>
          <p className="nc-postmark"><i aria-hidden="true" /> NAIWA POST</p>
          <h1>奶蛙证书签发处</h1>
          <p className="nc-intro">挑一枚奶蛙邮票，请家人见证，还能领走同名的传统与抗量子证书。</p>
        </div>
        <div aria-hidden="true" className="nc-mail">
          <span className="nc-mail-lines" />
          <div className="nc-envelope"><img src="/assets/naiwa/mail.webp" width="760" height="1140" alt="" /></div>
        </div>
      </header>

      <CertificateTour step={step} onStep={setStep} profile={guideProfile} onProfile={setGuideProfile} name={name} onName={changeName}
        mode={mode} onMode={changeMode} credentials={signed?.credentials} busy={busy} error={error} />

      <div className="nc-workspace">
        <section className="nc-board" aria-labelledby="nc-preview-title">
          <div className="nc-board-top"><h2 id="nc-preview-title">证书预览</h2><span data-signed={!!signed}><i />{signed ? "已盖章" : "待签发"}</span></div>
          <div className="nc-sheet"><CertificatePaper paperRef={paperRef} name={name.trim()} edition={edition} witness={witness} issue={signed?.issue || null} /></div>
        </section>

        <form id="nc-issue-form" className="nc-form" onSubmit={sign}>
          <h2>填写签发单</h2>
          <div className="nc-field">
            <label htmlFor="nc-name">证书颁给谁</label>
            <input id="nc-name" disabled={busy} value={name} placeholder="填写名字或昵称" required maxLength={20} pattern={".*\\S.*"}
              title="请填写名字或昵称" onChange={event => changeName(event.target.value)} />
          </div>
          <fieldset className="nc-editions" disabled={busy}>
            <legend>选择称号邮票</legend>
            {editions.map(item => <label key={item.pose} className="nc-edition">
              <input type="radio" name="edition" checked={edition === item} onChange={() => { edit(); setEdition(item); }} />
              <span className="nc-mini-stamp" style={{ backgroundColor: item.color }}><img src={`/assets/naiwa/${item.pose}.webp`} alt="" width="760" height="1140" /></span>
              <span>{item.title}</span><i aria-hidden="true" />
            </label>)}
          </fieldset>
          <p className="nc-choice">见证人 <strong>{witness.name}</strong><a href="#nc-witness-title">更换</a></p>
          <div className="nc-field nc-mode">
            <label htmlFor="nc-mode">签发类型</label>
            <select id="nc-mode" disabled={busy} value={mode} onChange={event => changeMode(event.target.value as IssueMode)}>
              <ModeOptions />
            </select>
            {mode !== "picture" && <p>本页创建本地测试 CA，用于签名联调。系统默认不信任这些根。离开或刷新页面后，根私钥即释放。</p>}
          </div>
          {signed
            ? <DownloadCertificate key={signed.issue.serial} paper={signed.paper} issue={signed.issue} />
            : <button type="submit" className="nc-action" disabled={busy}>{busy ? "正在生成密钥并签发…" : "请奶蛙盖章签发"} <span aria-hidden="true">→</span></button>}
          {!!signed?.credentials.length && <a className="nc-jump" href="#nc-credentials-title">查看并下载 X.509 证书 ↓</a>}
          {error && <p className="nc-error" role="alert">{error}</p>}
          <p className="nc-note" role="status">{busy ? "正在本机签发，请稍候。" : signed ? "已签发。修改名字、邮票或见证人可重新签发。" : "每种签发类型均附高清纪念图。"}</p>
        </form>

        {!!signed?.credentials.length && <CredentialDownloads onInspect={openFields} credentials={signed.credentials} serial={signed.issue.serial} />}

        <fieldset className="nc-witnesses" disabled={busy}>
          <legend id="nc-witness-title" tabIndex={-1}>邀请一位奶家见证人</legend>
          <div className="nc-gallery">
            {witnesses.map(member => <label key={member.id} className="nc-witness">
              <input type="radio" name="witness" checked={witness.id === member.id} onChange={() => { edit(); setWitness(member); }} />
              <span className="nc-photo"><img src={member.image} width={member.width} height={member.height} alt="" /><b aria-hidden="true">✓</b></span>
              <span>{member.name}</span>
            </label>)}
          </div>
        </fieldset>
      </div>
    </div>
  </main>;
}
