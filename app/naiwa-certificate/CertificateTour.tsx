"use client";
import { useEffect, useRef, useState } from "react";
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
  const [i, setI] = useState(0);
  const critical = (oid: string) => f.critical[oid] ? "关键扩展" : "非关键扩展";
  const fields = [
    ["持有人", "subject.commonName", f.subject, "小量仔递给你证书。先读 CN，这就是申请书上的昵称。奶CA用签名把它和后面的公钥绑定起来。"],
    ["持有人公钥算法", "subjectPublicKeyInfo.algorithm", f.publicKey + " · " + f.keyOid + (f.curve ? " · P-256 ("+f.curve+")" : ""), "这把公钥采用什么算法？OID 是算法的唯一编号；椭圆曲线证书还要注明具体曲线。"],
    ["持有人公钥", "subjectPublicKeyInfo.subjectPublicKey", f.publicBytes + " 字节", "这就是申请书里那把公钥。别人可以用它检验你发来的签名，你用来签名的私钥始终自己保管。", f.publicHex],
    ["签发者", "issuer.commonName", f.issuer, "沿着这个名字找奶CA的根证书。名字可以重名，还要用根证书中的公钥验签。"],
    ["序列号", "serialNumber", f.serial, "这是奶CA给本张证书分配的号码。同一个签发者用它区分不同证书；办证领取码则用来找这一批申请。"],
    ["开始生效", "validity.notBefore", f.from, "这是有效期的起点，按 UTC 显示。验证时先看当前时间是否已到这一刻。"],
    ["到期时间", "validity.notAfter", f.until, "再看有效期的终点。过期后即使数学验签仍通过，也不能再按有效证书接受。"],
    ["证书版本", "version", "X.509 v" + f.version, "这张证书用了第三版格式，因此可以携带下面的用途、约束和密钥标识等扩展。"],
    ["基本约束", "extensions.basicConstraints · 2.5.29.19", "CA = " + String(f.ca).toUpperCase() + " · " + critical("2.5.29.19"), "CA 为 FALSE 表明你拿到的是持有人证书，不能用它继续签发下级证书。验证程序必须理解标为关键的扩展。"],
    ["密钥用途", "extensions.keyUsage · 2.5.29.15", (f.digitalSignature ? "digitalSignature" : "未声明数字签名") + " · " + critical("2.5.29.15"), "这里把公钥的用途限定为数字签名。例如，你签一段消息后，对方可以用这张证书里的公钥核验。"],
    ["主体密钥标识", "extensions.subjectKeyIdentifier · 2.5.29.14", f.ski + " · " + critical("2.5.29.14"), "这是持有人公钥的简短标识。换了公钥，就要重新看这个值。"],
    ["签发方密钥标识", "extensions.authorityKeyIdentifier · 2.5.29.35", f.aki + " · " + critical("2.5.29.35"), "这个值用来寻找签名密钥。打开奶CA的根证书，对照它的主体密钥标识，两者应一致。"],
    ["正文声明的签名算法", "tbsCertificate.signature", f.tbsOid, "奶CA先在待签正文里写明签名算法。稍后核对外层的算法编号，两处应该一致。"],
    ["待签正文", "tbsCertificate", f.tbsBytes + " 字节", "申请人给 CSR 签过一次。现在轮到奶CA用自己的私钥签这段包含身份、公钥、序列号和有效期的 DER 正文。", f.tbsHex],
    ["外层签名算法", "signatureAlgorithm", f.algorithm + " · " + f.signatureOid, "验证程序据此选择验签算法，并检查它与正文声明的算法一致。"],
    ["奶CA的签名值", "signatureValue", f.signatureBytes + " 字节", "最后这串字节就是奶签名。下一站取奶CA的公钥，对这段签名和刚才的待签正文做实际验签。", f.signatureHex],
  ];
  const [name, path, value, explanation, bytes] = fields[i];
  return <section className="nc-lesson">
    <label>逐字段读证书 <select value={i} onChange={e => setI(Number(e.target.value))}>{fields.map(([label], n) =>
      <option value={n} key={label}>{n+1} / {fields.length} · {label}</option>)}</select></label>
    <div aria-live="polite"><h3>{name}</h3><code>{path}</code><output>{value}</output>
      <p><b>小量仔</b>　{explanation}</p>{bytes && <details key={i}><summary>展开完整十六进制值</summary><pre>{bytes}</pre></details>}</div>
    <div className="nc-row"><button type="button" disabled={!i} onClick={() => setI(i-1)}>上一项</button>
      <button className="nc-primary" type="button" onClick={() => i+1 === fields.length ? onVerify() : setI(i+1)}>{i+1 === fields.length ? "去验签" : "读下一项 →"}</button></div>
  </section>;
}
