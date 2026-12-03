"use client";
import { useEffect, useRef, useState } from "react";
import DocumentMap, { type DocumentField } from "./DocumentMap";
import type { Credential } from "./pki-types";

export function SignatureCheck({ credential }: { credential: Credential }) {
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
      const published = await fetch("/api/naiwa-ca/roots/" + credential.profile, { signal: task.signal });
      if (!published.ok) throw new Error("根证书暂时无法读取");
      const root = await published.text();
      const valid = root.trim() === credential.rootPem.trim() && await verifyHolderSignature(credential.certificatePem, root, task.signal);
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

export default function FieldReader({ credential, onVerify }: { credential: Credential; onVerify: () => void }) {
  const f = credential.facts;
  const critical = (oid: string) => f.critical[oid] ? "关键扩展" : "非关键扩展";
  const fields = {
    tbs: { label: "待签正文", path: "tbsCertificate", value: f.tbsBytes + " 字节",
      help: "申请人给 CSR 签过一次。现在轮到奶CA用自己的私钥签这段包含身份、公钥、序列号和有效期的 DER 正文。", hex: f.tbsHex },
    version: { label: "证书版本", path: "tbsCertificate.version", value: "X.509 v" + f.version,
      help: "这张证书用了第三版格式，因此可以携带下面的用途、约束和密钥标识等扩展。" },
    serial: { label: "序列号", path: "tbsCertificate.serialNumber", value: f.serial,
      help: "这是奶CA给本张证书分配的号码。同一个签发者用它区分不同证书；办证领取码则用来找这一批申请。" },
    tbsAlgorithm: { label: "正文声明的签名算法", path: "tbsCertificate.signature", value: f.tbsOid,
      help: "奶CA先在待签正文里写明签名算法。稍后核对外层的算法编号，两处应该一致。", preview: f.tbsOid },
    issuer: { label: "签发者", path: "tbsCertificate.issuer.commonName", value: f.issuer,
      help: "沿着这个名字找奶CA的根证书。名字可以重名，还要用根证书中的公钥验签。" },
    from: { label: "开始生效", path: "tbsCertificate.validity.notBefore", value: f.from,
      help: "这是有效期的起点，按 UTC 显示。验证时先看当前时间是否已到这一刻。", preview: f.from.slice(0, 10) },
    until: { label: "到期时间", path: "tbsCertificate.validity.notAfter", value: f.until,
      help: "再看有效期的终点。过期后即使数学验签仍通过，也不能再按有效证书接受。", preview: f.until.slice(0, 10) },
    subject: { label: "持有人", path: "tbsCertificate.subject.commonName", value: f.subject,
      help: "这是申请书中的昵称 CN。奶CA把它和你的公钥写进同一份证书，再用自己的私钥签名。" },
    keyAlgorithm: { label: "持有人公钥算法", path: "tbsCertificate.subjectPublicKeyInfo.algorithm", value: f.publicKey + " · " + f.keyOid + (f.curve ? " · P-256 ("+f.curve+")" : ""),
      help: "这把公钥采用什么算法？OID 是算法的唯一编号；椭圆曲线证书还要注明具体曲线。", preview: f.publicKey + (f.curve ? " · P-256" : "") },
    key: { label: "持有人公钥", path: "tbsCertificate.subjectPublicKeyInfo.subjectPublicKey", value: f.publicBytes + " 字节",
      help: "这就是申请书里那把公钥。别人可以用它检验你发来的签名，你用来签名的私钥始终自己保管。", hex: f.publicHex, preview: f.publicBytes + " 字节 · " + f.publicHex.slice(0, 8) + "…" },
    constraints: { label: "基本约束", path: "tbsCertificate.extensions.basicConstraints · 2.5.29.19", value: "CA = " + String(f.ca).toUpperCase() + " · " + critical("2.5.29.19"),
      help: "CA 为 FALSE 表明你拿到的是持有人证书，不能用它继续签发下级证书。验证程序必须理解标为关键的扩展。" },
    usage: { label: "密钥用途", path: "tbsCertificate.extensions.keyUsage · 2.5.29.15", value: (f.digitalSignature ? "digitalSignature" : "未声明数字签名") + " · " + critical("2.5.29.15"),
      help: "这里把公钥的用途限定为数字签名。例如，你签一段消息后，对方可以用这张证书里的公钥核验。" },
    ski: { label: "主体密钥标识", path: "tbsCertificate.extensions.subjectKeyIdentifier · 2.5.29.14", value: f.ski + " · " + critical("2.5.29.14"),
      help: "这是持有人公钥的简短标识。换了公钥，就要重新看这个值。", preview: f.ski.slice(0, 12) + "…" },
    aki: { label: "签发方密钥标识", path: "tbsCertificate.extensions.authorityKeyIdentifier · 2.5.29.35", value: f.aki + " · " + critical("2.5.29.35"),
      help: "这个值用来寻找签名密钥。打开奶CA的根证书，对照它的主体密钥标识，两者应一致。", preview: f.aki.slice(0, 12) + "…" },
    outerAlgorithm: { label: "外层签名算法", path: "signatureAlgorithm", value: f.algorithm + " · " + f.signatureOid,
      help: "验证程序据此选择验签算法，并检查它与正文声明的算法一致。", preview: f.algorithm },
    signature: { label: "奶CA的签名值", path: "signatureValue", value: f.signatureBytes + " 字节",
      help: "奶CA对待签正文计算出这串签名。下一站用奶CA根证书里的公钥，将签名和正文一起送去验证。", hex: f.signatureHex, preview: f.signatureBytes + " 字节 · " + f.signaturePrefix + "…" },
  } satisfies Record<string, DocumentField>;
  return <section className="nc-map-reader">
    <DocumentMap label="X.509 证书字段图" kind="certificate" fields={fields}>{spot => <>
      <header className="nc-engraved-title"><img src="/assets/naiwa-post/scroll-v1.webp" width="60" height="64" alt="" />
        <div><small>NAIWA CERTIFICATE AUTHORITY</small><h2>公钥证书</h2></div></header>
      <section className="nc-doc-body" aria-label="待签正文">
        <div className="nc-doc-section-head">{spot("tbs", "nc-band-spot")}</div>
        <div className="nc-doc-grid nc-doc-id">{spot("version")}{spot("serial")}{spot("tbsAlgorithm")}</div>
        <div className="nc-doc-recipient">{spot("subject", "nc-name-spot")}</div>
        <div className="nc-doc-grid nc-doc-dates">{spot("issuer")}{spot("from")}{spot("until")}</div>
        <div className="nc-doc-grid nc-doc-key">{spot("keyAlgorithm")}{spot("key")}</div>
        <div className="nc-doc-caption">证书扩展</div>
        <div className="nc-doc-grid nc-doc-ext">{spot("constraints")}{spot("usage")}{spot("ski")}{spot("aki")}</div>
      </section>
      <footer className="nc-doc-sign"><div className="nc-doc-stamp" aria-hidden="true">奶CA<br/>签发</div>
        {spot("outerAlgorithm")}{spot("signature")}</footer>
    </>}</DocumentMap>
    <button className="nc-primary" type="button" onClick={onVerify}>用奶CA公钥验签 →</button>
  </section>;
}
