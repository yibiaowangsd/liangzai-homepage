"use client";

import { useState } from "react";
import { certificateDer } from "./certificate-encoding";
import { profiles, type Credential, type Profile } from "./pki-types";

export function FileLink({ name, contents, children, onDownload }: { name: string; contents: string | Uint8Array<ArrayBuffer>; children: string; onDownload?: () => void }) {
  function download() {
    const type = typeof contents === "string" ? "application/octet-stream" : "application/pkix-cert";
    const url = URL.createObjectURL(new Blob([contents], { type }));
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    onDownload?.();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  return <button type="button" onClick={download}>{children}</button>;
}

export default function CredentialDownloads({ credentials, serial, onInspect }: { credentials: Credential[]; serial: string; onInspect: (profile: Profile) => void }) {
  const [extension, setExtension] = useState<"pem" | "cert">("pem");
  const binary = extension === "cert";
  return <section className="nc-credentials" aria-labelledby="nc-credentials-title">
    <h2 id="nc-credentials-title" tabIndex={-1}>X.509 签发结果</h2>
    <p>每种算法有一张持有人证书和一张对应的奶CA根证书。签发回执可以重复领取。</p>
    <label className="nc-format nc-mode">证书下载格式
      <select value={extension} onChange={e => setExtension(e.target.value === "cert" ? "cert" : "pem")}>
        <option value="pem">.pem · PEM 文本</option>
        <option value="cert">.cert · DER 二进制</option>
      </select>
    </label>
    <div className="nc-chains">
      {credentials.map(c => {
        const prefix = `${serial}-${c.profile}`;
        const ca = `${prefix}-ca`, leaf = `${prefix}-holder`;
        const commands = binary ? [
          `openssl x509 -inform DER -in ${ca}.cert -out ${ca}.pem`,
          `openssl x509 -inform DER -in ${leaf}.cert -out ${leaf}.pem`,
        ] : [];
        commands.push(`openssl verify -x509_strict -check_ss_sig -CAfile ${ca}.pem ${leaf}.pem`);
        return <article key={c.profile}>
          <h3>{profiles[c.profile].label}</h3><strong>{profiles[c.profile].algorithm}</strong>
          <dl><dt>签发者</dt><dd>{c.issuer}</dd><dt>持有人证书到期</dt><dd><time dateTime={c.expires}>{new Date(c.expires).toISOString().slice(0, 10)} UTC</time></dd></dl>
          <div className="nc-pem-actions">
            <FileLink name={`${leaf}.${extension}`} contents={binary ? certificateDer(c.certificatePem) : c.certificatePem}>持有人证书</FileLink>
            <FileLink name={`${ca}.${extension}`} contents={binary ? certificateDer(c.rootPem) : c.rootPem}>根 CA 证书</FileLink>
          </div>
          <button type="button" className="nc-read-fields" onClick={() => onInspect(c.profile)}>让小量仔读这张证书</button>
          <details><summary>用 OpenSSL 验证证书链</summary>
            <p>将两份证书下载到同一目录后运行。{c.profile === "pq" && "ML-DSA 需要支持该算法的版本，例如 OpenSSL 3.5。"}</p>
            <pre>{commands.join("\n")}</pre>
          </details>
        </article>;
      })}
    </div>
  </section>;
}
