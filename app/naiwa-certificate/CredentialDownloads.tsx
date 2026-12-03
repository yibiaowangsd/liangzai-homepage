"use client";

import { profiles, type Credential, type Profile } from "./pki-types";

function FileLink({ name, contents, children }: { name: string; contents: string; children: string }) {
  // These small ASCII PEM files stay local. No secret is placed in a page URL.
  function download() {
    const url = URL.createObjectURL(new Blob([contents], { type: "application/octet-stream" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  return <button type="button" onClick={download}>{children}</button>;
}

export default function CredentialDownloads({ credentials, serial, onInspect }: { credentials: Credential[]; serial: string; onInspect: (profile: Profile) => void }) {
  return <section className="nc-credentials" aria-labelledby="nc-credentials-title">
    <h2 id="nc-credentials-title" tabIndex={-1}>X.509 签发结果</h2>
    <p>根 CA 与持有人证书的签名均已校验。持有人私钥以明文 PKCS#8 导出，请自行保管。</p>
    <div className="nc-chains">
      {credentials.map(c => {
        const prefix = `${serial}-${c.profile}`;
        const ca = `${prefix}-ca.pem`, leaf = `${prefix}-holder.pem`;
        return <article key={c.profile}>
          <h3>{profiles[c.profile].label}</h3><strong>{profiles[c.profile].algorithm}</strong>
          <dl><dt>签发者</dt><dd>{c.issuer}</dd><dt>持有人证书到期</dt><dd><time dateTime={c.expires}>{new Date(c.expires).toISOString().slice(0, 10)} UTC</time></dd></dl>
          <div className="nc-pem-actions">
            <FileLink name={leaf} contents={c.certificatePem}>持有人证书</FileLink>
            <FileLink name={ca} contents={c.rootPem}>根 CA 证书</FileLink>
            <FileLink name={`${prefix}-holder-key.pem`} contents={c.privateKeyPem}>持有人私钥</FileLink>
          </div>
          <button type="button" className="nc-read-fields" onClick={() => onInspect(c.profile)}>让小量仔读这张证书</button>
          <details><summary>用 OpenSSL 验证证书链</summary>
            <p>将两份证书下载到同一目录后运行。{c.profile === "pq" && "ML-DSA 需要支持该算法的版本，例如 OpenSSL 3.5。"}</p>
            <pre>openssl verify -x509_strict -check_ss_sig -CAfile {ca} {leaf}</pre>
          </details>
        </article>;
      })}
    </div>
  </section>;
}
