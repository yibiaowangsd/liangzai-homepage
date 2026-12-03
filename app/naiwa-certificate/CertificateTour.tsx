"use client";

import { useEffect, useRef, useState } from "react";
import { profiles, type Credential, type IssueMode, type Profile } from "./pki-types";

const stops = [
  { name: "奶钥匙", action: "配钥匙", pose: "key", image: "/assets/naiwa/key.webp", title: "哪把钥匙可以交给别人？" },
  { name: "奶证书", action: "读字段", pose: "book", image: "/assets/naiwa-post/scroll-v1.webp", title: "打开奶证书，里面装了什么？" },
  { name: "奶CA", action: "签证书", pose: "mail", image: "/assets/naiwa-post/ca-v1.webp", title: "轮到奶CA，签的是哪一段？" },
  { name: "奶签名", action: "验签名", pose: "peek", image: "/assets/naiwa-post/seal-v1.webp", title: "拿到证书，怎么认出奶CA的签名？" },
] as const;

export function ModeOptions() {
  return <>
    <option value="both">传统＋抗量子双证书</option>
    <option value="classic">传统证书 · ECDSA P-256</option>
    <option value="pq">抗量子证书 · ML-DSA-65</option>
    <option value="picture">仅奶蛙纪念图</option>
  </>;
}

function Fields({ credential, name }: { credential?: Credential; name: string }) {
  const f = credential?.facts;
  const dateTime = (iso: string) => iso.slice(0, 19).replace("T", " ");
  const fields = [
    ["持有人", f?.subject || name.trim() || "签发单上填写的名字"],
    ["签发者", f?.issuer || "为这张证书签名的奶CA"],
    ["序列号", f?.serial || "签发时由奶CA分配"],
    ["有效期", f ? `${dateTime(f.from)} 至 ${dateTime(f.until)} UTC` : "在哪段时间内可以使用"],
    ["持有人公钥", f ? `${f.publicKey} · ${f.publicBytes} 字节` : "公开的钥匙和对应算法"],
    ["密钥用途", f ? (f.digitalSignature ? "数字签名" : "未声明数字签名用途") : "这把钥匙可以做什么"],
    ["签名算法", f?.algorithm || "奶CA采用的签名算法"],
    ["奶签名", f ? `${f.signatureBytes} 字节 · 开头 ${f.signaturePrefix}…` : "签在待签正文上的数字签名值"],
  ];
  return <div className="nc-tour-fields">
    <p>{f ? `从本次持有人 PEM 解读 · X.509 v${f.version}` : "签发前的字段说明"}</p>
    <dl>{fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
  </div>;
}

function SignatureCheck({ credential }: { credential: Credential }) {
  const [status, setStatus] = useState<"ready" | "working" | "passed" | "invalid" | "error">("ready");
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  async function verify() {
    if (pending.current) return;
    const task = new AbortController();
    pending.current = task;
    setStatus("working");
    try {
      const { verifyHolderSignature } = await import("./read-certificate");
      const valid = await verifyHolderSignature(credential.certificatePem, credential.rootPem, task.signal);
      if (!task.signal.aborted) setStatus(valid ? "passed" : "invalid");
    } catch {
      if (!task.signal.aborted) setStatus("error");
    } finally { pending.current = null; }
  }
  return <>
    <button type="button" className="nc-tour-action" disabled={status === "working"} onClick={verify}>{status === "working" ? "正在验签…" : "用奶CA公钥验签"}</button>
    <p role="status" className="nc-tour-verdict">{status === "passed" ? `验签通过。奶CA的公钥验证了这 ${credential.facts.tbsBytes} 字节的证书正文和 ${credential.facts.signatureBytes} 字节的签名。` :
      status === "invalid" ? "验签未通过，签名与正文或签发者公钥不匹配。" :
      status === "error" ? "本次验签未完成，可以重试。" : ""}</p>
  </>;
}

type Props = {
  step: number; onStep: (step: number) => void; profile: Profile; onProfile: (profile: Profile) => void;
  name: string; onName: (name: string) => void; mode: IssueMode; onMode: (mode: IssueMode) => void;
  credentials?: Credential[]; busy: boolean; error: string;
};

export default function CertificateTour({ step, onStep, profile, onProfile, name, onName, mode, onMode, credentials, busy, error }: Props) {
  const scene = stops[step];
  const credential = credentials?.find(c => c.profile === profile) ?? credentials?.[0];
  const next = (label: string, to = step + 1) => <button type="button" className="nc-tour-action" onClick={() => onStep(to)}>{label} <span aria-hidden="true">→</span></button>;
  const profileSwitch = (credentials?.length ?? 0) > 1 && <label className="nc-tour-picker">正在看
    <select value={credential?.profile} onChange={event => onProfile(event.target.value as Profile)}>{credentials!.map(c => <option key={c.profile} value={c.profile}>{profiles[c.profile].algorithm}</option>)}</select>
  </label>;
  return <details className="nc-tour" id="nc-tour" open>
    <summary id="nc-tour-heading"><h2>小量仔带你办证</h2><span aria-hidden="true" /></summary>
    <nav className="nc-tour-stops" aria-label="办证导览步骤">{stops.map((s, i) =>
      <button type="button" key={s.name} aria-current={step === i ? "step" : undefined} onClick={() => onStep(i)}>
        <img src={s.image} width="34" height="34" alt="" />{s.action}
      </button>)}</nav>
    <div className="nc-tour-spread">
      <figure className="nc-tour-cast" data-pose={scene.pose}>
        <div className="nc-tour-pair">
          <img className="nc-tour-host" src="/assets/characters-v2/arsenal-liangzai-clean.webp" width="1024" height="1536" alt="蓝白色的小量仔" />
          <img className="nc-tour-guest" src={scene.image} width="760" height="1140" alt={scene.name} />
        </div>
        <figcaption>小量仔 <span>与</span> {scene.name}</figcaption>
      </figure>
      <div className="nc-tour-speech">
        <h3>{scene.title}</h3>
        {step === 0 && <>
          <p>“看，奶钥匙是一对！公钥可以装进证书，私钥由持有人自己保管。先告诉我，这对钥匙要交给谁？”</p>
          <label className="nc-tour-name">持有人名字<input value={name} onChange={event => onName(event.target.value)} maxLength={20} disabled={busy} placeholder="名字或昵称" /></label>
          {next("和奶证书一起读字段")}
        </>}
        {step === 1 && <>
          <p>“奶证书把名字和公钥写在一起，再记下谁来作证、能用多久。私钥留在持有人手里。”</p>
          {profileSwitch}<Fields credential={credential} name={name} />
          {next("去奶CA的签发台")}
        </>}
        {step === 2 && <>
          <p>“奶CA先把持有人、有效期和公钥等字段编码成待签正文（TBSCertificate），用自己的私钥对正文签名，再把正文、签名算法和签名值装成一张 X.509 证书。”</p>
          <label className="nc-tour-picker">本次签发<select value={mode} disabled={busy} onChange={e => onMode(e.target.value as IssueMode)}><ModeOptions /></select></label>
          <p className="nc-tour-aside">{mode === "picture" ? "这次只盖纪念图红章。选一种数字证书，就能试试真正的奶签名。" :
            mode === "both" ? "双证书会请来两位奶CA。传统奶CA用 ECDSA，抗量子奶CA用 ML-DSA，各签一张。" :
            `本次奶CA用 ${profiles[mode].algorithm} 签发。纪念图上的红章用于留念，数字签名保存在 PEM 证书中。`}</p>
          {credentials ? next(mode === "picture" ? "看看验签需要什么" : "去验这张证书") :
            <button type="submit" form="nc-issue-form" id="nc-tour-sign" className="nc-tour-action" disabled={busy}>{busy ? "奶CA正在签发…" : mode === "picture" ? "给纪念图盖章" : "请奶CA实际签发"}</button>}
          {error && <p role="alert">{error}</p>}
        </>}
        {step === 3 && <>
          <p>“奶签名来报到。把持有人证书里的正文和签名取出来，再从对应根证书里取奶CA的公钥，就能核对这份签名。”</p>
          {credential ? <>{profileSwitch}<SignatureCheck key={credential.certificatePem} credential={credential} /></> :
            <>{mode === "picture" && <p className="nc-tour-aside">仅纪念图没有数字签名。到签发台选择传统或抗量子证书就能体验。</p>}{next("回签发台领数字证书", 2)}</>}
          <p className="nc-tour-aside">验签验证正文和签名是否匹配。是否信任这个本地测试根，由使用方决定。</p>
        </>}
      </div>
    </div>
  </details>;
}
