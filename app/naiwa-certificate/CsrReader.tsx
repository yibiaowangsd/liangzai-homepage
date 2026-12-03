"use client";

import { useState } from "react";
import DocumentMap from "./DocumentMap";
import { profiles, type Profile } from "./pki-types";
import type { csrFields } from "./csr-fields";

export type PublicRequestView = { profile: Profile; csr: string; fields: ReturnType<typeof csrFields> };

export function CsrFormat() {
  return <section className="nc-csr-format" aria-label="CSR 格式说明"><h2>一份 CSR 里装着什么？</h2>
    <p>PKCS#10 把申请书分成三部分。申请人用自己的私钥签正文，奶CA用正文里的公钥核验。</p>
    <ol><li><b>申请正文</b><span>版本、申请人、公钥和属性</span></li>
      <li><b>签名算法</b><span>告诉奶CA怎么验签</span></li><li><b>申请人签名</b><span>对正文 DER 字节的签名值</span></li></ol>
    <details><summary>PEM 文件怎么看？</summary>
      <p>首尾两行标出文件类型，中间是整份 ASN.1 申请书二进制编码的 Base64 文本。本页生成的申请书使用 DER 编码。</p>
      <pre>{["-----BEGIN CERTIFICATE REQUEST-----", "（整份申请书的 Base64 内容）", "-----END CERTIFICATE REQUEST-----"].join("\n")}</pre>
    </details>
  </section>;
}

export default function CsrReader({ requests }: { requests: PublicRequestView[] }) {
  const [profile, setProfile] = useState(requests[0].profile);
  const item = requests.find(r => r.profile === profile) || requests[0];
  return <section className="nc-map-reader">
    {requests.length > 1 && <label>查看哪份 CSR<select value={item.profile} onChange={e => setProfile(e.target.value as Profile)}>
      {requests.map(r => <option key={r.profile} value={r.profile}>{profiles[r.profile].algorithm}</option>)}</select></label>}
    <DocumentMap key={item.profile} label="PKCS#10 申请书字段图" kind="request" fields={item.fields}>{spot => <>
      <header className="nc-engraved-title"><img src="/assets/naiwa/mail.webp" width="48" height="60" alt="" />
        <div><small>PKCS #10</small><h2>证书签名申请书</h2></div></header>
      <div className="nc-doc-body"><div className="nc-doc-section-head">{spot("info", "nc-band-spot")}</div>
        <div className="nc-doc-grid nc-csr-grid">{spot("version")}{spot("subject")}{spot("algorithm")}{spot("key")}{spot("attributes")}</div></div>
      <footer className="nc-doc-sign">{spot("sigAlgorithm")}{spot("sig")}</footer>
    </>}</DocumentMap>
    <details><summary>查看这份 CSR 的 PEM 原文</summary><p>首尾两行标明申请书类型。中间的 Base64 文本编码了上图中的申请正文、签名算法和签名值。</p><pre>{item.csr}</pre></details>
  </section>;
}
