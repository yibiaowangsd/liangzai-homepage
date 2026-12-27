"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import PageIntro from "../experience/PageIntro";
import CredentialDownloads, { FileLink } from "./CredentialDownloads";
import CsrReader, { CsrFormat, type PublicRequestView } from "./CsrReader";
import FieldReader, { SignatureCheck } from "./CertificateTour";
import { profiles, type Credential, type Prepared, type Profile, type Receipt } from "./pki-types";
import { route, stages, type Stage } from "./stages";

type Selection = Profile | "both";
type Draft = { name: string; mode: Selection; source: "generate" | "import"; requests?: Omit<Prepared, "privateKeyPem">[] };
const blank: Draft = { name: "", mode: "classic", source: "generate" };
const storageKey = "naiwa-ca-application-1";
const steps = Object.keys(stages) as Stage[];
const selected = (mode: Selection): Profile[] => mode === "both" ? ["classic", "pq"] : [mode];
const go = (stage: Stage, id = "", profile = "") => window.location.assign(route(stage, id, profile));

function saveDraft(draft: Draft) {
  // Only public application material crosses full page navigations.
  try { sessionStorage.setItem(storageKey, JSON.stringify(draft)); }
  catch { throw new Error("此标签页暂时无法保存申请进度。请允许站点使用会话存储后重试。"); }
}
function message(e: unknown) { return e instanceof Error ? e.message : "本次操作未完成，可以重试。"; }
async function responseBody(response: Response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "暂时无法连接签发服务，请稍后重试。");
  return data;
}

function Registration({ initial }: { initial: Draft }) {
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState("");
  async function proceed(e: FormEvent) {
    e.preventDefault();
    try {
      const { validName } = await import("./csr");
      const name = draft.name.trim();
      if (draft.source === "generate" && !validName(name)) throw new Error("请填写 1 至 20 个可见字符的昵称。");
      saveDraft({ name, mode: draft.mode, source: draft.source }); go("prepare");
    } catch (e) { setError(message(e)); }
  }
  return <form className="nc-service-form nc-registration" onSubmit={proceed}>
    <h2>申请信息</h2>
    <label>申请方式<select value={draft.source} onChange={e => setDraft({ ...draft, source: e.target.value as Draft["source"] })}>
      <option value="generate">在浏览器生成密钥和 CSR</option><option value="import">导入已有的 CSR</option></select></label>
    {draft.source === "generate" && <div className="nc-name">
      <label>持有人昵称（CN）<input required maxLength={40} value={draft.name} placeholder="1 至 20 个可见字符" aria-describedby="nc-name-hint"
        onChange={e => setDraft({ ...draft, name: e.target.value })} /></label>
      <small id="nc-name-hint">昵称将写入证书，请勿使用真实姓名。</small>
    </div>}
    <label>签名算法<select value={draft.mode} onChange={e => setDraft({ ...draft, mode: e.target.value as Selection })}>
      <option value="classic">ECDSA P-256（传统签名）</option><option value="pq">ML-DSA-65（抗量子签名）</option>
      <option value="both">各申请一张，共两张证书</option></select></label>
    <div className="nc-start">
      <button className="nc-primary">准备 CSR</button>
      <a href={route("collect")}>输入领取码</a>
    </div>
    {error && <p role="alert">{error}</p>}
  </form>;
}

function Preparation({ draft }: { draft: Draft }) {
  const [items, setItems] = useState<(Prepared & PublicRequestView)[]>([]);
  const [inputs, setInputs] = useState({ classic: "", pq: "" });
  const [downloaded, setDownloaded] = useState<Profile[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function prepare(e: FormEvent) {
    e.preventDefault(); if (busy) return;
    setBusy(true); setError("");
    try {
      const prepared: (Prepared & PublicRequestView)[] = [];
      const { prepareRequest } = await import("./enrollment");
      const { readCsr } = await import("./csr");
      const { csrFields } = await import("./csr-fields");
      for (const profile of selected(draft.mode)) {
        const local = draft.source === "generate" ? await prepareRequest(profile, draft.name) : undefined;
        const csr = local?.csr ?? inputs[profile].trim();
        const parsed = readCsr(csr);
        if (parsed.profile !== profile) throw new Error("申请书的算法与所选证书类型不一致。");
        prepared.push({ profile, csr, name: parsed.name, privateKeyPem: local?.privateKeyPem, fields: csrFields(parsed) });
      }
      if (prepared.some(r => r.name !== prepared[0].name)) throw new Error("双证申请的昵称须一致。");
      setItems(prepared);
    } catch (e) { setError(message(e)); }
    finally { setBusy(false); }
  }
  function proceed() {
    try {
      saveDraft({ ...draft, name: items[0].name, requests: items.map(({ profile, name, csr }) => ({ profile, name, csr })) });
      go("submit");
    } catch (e) { setError(message(e)); }
  }
  const remaining = items.filter(r => r.privateKeyPem && !downloaded.includes(r.profile)).length;
  if (!draft.name && draft.source === "generate") return <div className="nc-service-form"><CsrFormat /><a href={route("apply")}>填写申请信息</a></div>;
  return <div className="nc-service-form">
    {items.length === 0 && <CsrFormat />}
    {items.length === 0 ? <form className="nc-service-form" onSubmit={prepare}>
      {draft.source === "import" ? <>{selected(draft.mode).map(p => <label key={p}>{profiles[p].algorithm} · CSR
        <textarea required spellCheck={false} rows={6} maxLength={18000} placeholder="-----BEGIN CERTIFICATE REQUEST-----" value={inputs[p]} onChange={e => setInputs({ ...inputs, [p]: e.target.value })} /></label>)}
        <p>只粘贴 CSR，切勿输入私钥。主体只填写一个昵称（CN），请省略扩展请求、组织和域名字段。</p></>
        : <p><strong>{draft.name}</strong> · {selected(draft.mode).map(p => profiles[p].algorithm).join("、")}</p>}
      <button className="nc-primary" disabled={busy}>{busy ? "正在处理…" : draft.source === "import" ? "读取 CSR" : "在本机生成密钥和 CSR"}</button></form>
      : <>{items.map(item => <article className="nc-slip" key={item.profile}><b>{profiles[item.profile].label} · {item.name}</b>
        <div className="nc-pem-actions"><FileLink name={'naiwa-'+item.profile+'.csr.pem'} contents={item.csr}>下载 CSR</FileLink>
          {item.privateKeyPem && <FileLink name={'naiwa-'+item.profile+'-holder-key.pem'} contents={item.privateKeyPem}
            onDownload={() => setDownloaded(current => [...new Set([...current, item.profile])])}>{downloaded.includes(item.profile) ? "重新下载私钥" : "保存私钥"}</FileLink>}</div></article>)}
        {draft.source === "generate" && <p role="status" className="nc-download-progress">
          {remaining ? `还有 ${remaining} 把私钥未保存。请依次点击“保存私钥”，再核对申请。` : "请确认私钥文件已下载到本机。离开本页后，无法补发私钥。"}
        </p>}
        <button className="nc-primary" disabled={remaining > 0} onClick={proceed}>核对申请</button>
        <CsrReader requests={items.map(({ profile, csr, fields }) => ({ profile, csr, fields }))} /></>}
    {error && <p role="alert">{error}</p>}
  </div>;
}

function Submission({ draft }: { draft: Draft }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const items = draft.requests;
  if (!items?.length) return <a href={route("prepare")}>先准备一份 CSR</a>;
  async function submit() {
    if (busy || !items) return;
    setBusy(true); setError("");
    try {
      const data = await responseBody(await fetch("/api/naiwa-ca/requests", { method: "POST",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ csrs: items.map(item => item.csr) }) }));
      go("issue", data.id);
    } catch (e) { setError(message(e)); setBusy(false); }
  }
  return <div className="nc-service-form">{items.map(item => <article key={item.profile} className="nc-slip">
    <b>{item.name} · {profiles[item.profile].label}</b><p>{profiles[item.profile].algorithm} · 用于数字签名</p>
    <details><summary>查看 CSR 原文</summary><pre>{item.csr}</pre></details></article>)}
    <button className="nc-primary" onClick={submit} disabled={busy}>{busy ? "正在提交…" : "提交申请"}</button>
    {error && <p role="alert">{error}</p>}</div>;
}

function ReceiptCode({ code }: { code: string }) {
  const output = useRef<HTMLOutputElement>(null);
  const [feedback, setFeedback] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setFeedback("领取码已复制。");
    } catch {
      const selection = window.getSelection();
      if (output.current && selection) selection.selectAllChildren(output.current);
      setFeedback("请手动复制上方领取码。");
    }
  }
  return <div className="nc-receipt-code">
    <output ref={output} aria-label="领取码">{code}</output>
    <div className="nc-pem-actions">
      <button type="button" onClick={copy}>复制领取码</button>
      <FileLink name={`naiwa-${code.slice(0,10)}-receipt.txt`} contents={code}>下载领取码</FileLink>
    </div>
    <span role="status">{feedback}</span>
  </div>;
}

function PickupForm({ stage }: { stage: Stage }) {
  const [code, setCode] = useState("");
  return <form className="nc-service-form" onSubmit={e => { e.preventDefault(); go(stage, code.trim().toLowerCase()); }}>
    <label>领取码<input required spellCheck={false} autoCapitalize="none" pattern="[0-9a-fA-F]{64}" title="请输入完整的 64 位十六进制领取码" value={code} onChange={e => setCode(e.target.value.trim())} placeholder="粘贴回执上的 64 位领取码" /></label>
    <button className="nc-primary">查询证书</button></form>;
}

function Issued({ stage, id, profile, onProfile }: {
  stage: Stage;
  id: string;
  profile: string;
  onProfile: (value: string) => void;
}) {
  const [receipt, setReceipt] = useState<Receipt>();
  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    (async () => {
      if (!/^[a-f0-9]{64}$/.test(id)) throw new Error("领取码应为 64 位十六进制字符。");
      const r: Receipt = await responseBody(await fetch("/api/naiwa-ca/requests/"+id, { signal: controller.signal }));
      const { readCertificate } = await import("./read-certificate");
      const certs = r.certificates.map(cert => {
        const facts = readCertificate(cert.certificatePem);
        return { ...cert, facts, issuer: facts.issuer, expires: facts.until };
      });
      if (!controller.signal.aborted) { setReceipt(r); setCredentials(certs); }
    })().catch(e => { if (!controller.signal.aborted) setError(message(e)); });
    return () => controller.abort();
  }, [id, attempt]);
  if (!id) return <PickupForm stage={stage} />;
  if (error) return <div className="nc-service-form"><p role="alert">{error}</p><button onClick={() => { setError(""); setAttempt(n => n+1); }}>重试</button><a href={route(stage)}>重新输入领取码</a></div>;
  if (!receipt || !credentials.length) return <p role="status">正在查询签发结果…</p>;
  const cert = credentials.find(c => c.profile === profile) || credentials[0];
  if (stage === "issue") return <div className="nc-service-form">
    <article className="nc-slip"><b>已签发 · {cert.facts.subject}</b><p>CSR 签名核验通过，CA 已签发 {credentials.length} 张持有人证书。</p>
      <p>签发时间　{receipt.issuedAt.replace("T", " ").slice(0,19)} UTC</p>
      <strong>领取码</strong><ReceiptCode code={receipt.id} /></article>
    <a className="nc-primary" href={route("collect", id)}>领取证书</a></div>;
  if (stage === "collect") return <CredentialDownloads serial={'naiwa-'+id.slice(0,10)} credentials={credentials} onInspect={p => go("fields", id, p)} />;
  return <div className="nc-service-form">
    {credentials.length > 1 && <label>正在查看<select value={cert.profile} onChange={e => onProfile(e.target.value)}>{credentials.map(c =>
      <option key={c.profile} value={c.profile}>{profiles[c.profile].algorithm}</option>)}</select></label>}
    {stage === "fields" ? <FieldReader key={cert.profile} credential={cert} onVerify={() => go("verify",id,cert.profile)} />
      : <><article className="nc-slip"><b>{cert.facts.subject} · {profiles[cert.profile].algorithm}</b><p>签发方　{cert.issuer}</p></article>
        <SignatureCheck key={cert.profile} credential={cert} />
        <div className="nc-sidelinks">
          <a href={route("fields", id, cert.profile)}>查看证书字段</a>
          <a href={route("collect", id)}>重新下载证书</a>
          {cert.profile === "pq" && <a href="/pqc-practice/index.html?algorithm=ml-dsa&variant=65" referrerPolicy="no-referrer">用测试密钥体验 ML-DSA-65</a>}
        </div></>}
  </div>;
}

const subscribeToHydration = () => () => {};
const hydrated = () => true;
const serverSnapshot = () => false;

export default function CertificateDesk({ stage = "apply" }: { stage?: Stage }) {
  const ready = useSyncExternalStore(subscribeToHydration, hydrated, serverSnapshot);
  const entry = useMemo(() => {
    if (!ready) return null;
    const params = new URLSearchParams(window.location.search);
    let draft = blank;
    try { draft = JSON.parse(sessionStorage.getItem(storageKey) || "null") || blank; } catch { /* Allow direct receipt links. */ }
    const requested = params.get("profile");
    const preferred = requested === "pq" || requested === "classic" ? requested : "";
    if (stage === "apply" && preferred === "pq") draft = { ...draft, mode: "pq" };
    return { draft, id: params.get("ref") || "", preferred };
  }, [ready, stage]);
  const [selection, setSelection] = useState<string>();
  const profile = selection ?? entry?.preferred ?? "";
  const scene = stages[stage];
  const id = entry?.id || "";
  return (
    <main id="main-content" className="reading-page nc-desk">
      <PageIntro title={scene.title}
        actions={<><a href="/pqc-practice">密码实验室</a><a href="/pqc-arsenal?algorithm=ml-dsa&variant=65#weapons">ML-DSA 图鉴</a></>}
        back={stage !== "apply" && <a href={route("apply")}>返回证书实验</a>}>
        <p>{scene.text}</p>
      </PageIntro>

      <nav className="nc-route" aria-label="证书实验步骤">
        {steps.map((s, n) => {
          const withReceipt = ["issue", "collect", "fields", "verify"].includes(s);
          return (
            <a key={s} href={route(s, withReceipt ? id : "", profile)}
              aria-current={s === stage ? "step" : undefined}>
              <span>{String(n + 1).padStart(2, "0")}</span>{stages[s].label}
            </a>
          );
        })}
      </nav>

      <div className="nc-workspace">
        <div className="nc-task">
          {stage === "apply" ? <Registration key={entry ? "ready" : "initial"} initial={entry?.draft || blank} />
            : !entry ? <p role="status">正在读取申请进度…</p>
            : stage === "prepare" ? <Preparation draft={entry.draft} />
            : stage === "submit" ? <Submission draft={entry.draft} />
            : <Issued stage={stage} id={id} profile={profile} onProfile={setSelection} />}
        </div>
        <aside className="nc-note">
          <h2>{scene.note}</h2>
          {stage === "apply" && <dl className="nc-terms">
            <div><dt>证书用途</dt><dd>数字签名</dd></div>
            <div><dt>有效期</dt><dd>最长 30 天</dd></div>
          </dl>}
          <p>{scene.tip}</p>
        </aside>
      </div>
    </main>
  );
}
