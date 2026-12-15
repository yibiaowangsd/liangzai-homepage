// Match the subject of each investigation, rather than every term mentioned in it.
// New research still appears in the index before an editor refines the grouping.
export const fields = [
  {
    id: "protocols", title: "协议与握手",
    question: "这条连接究竟协商了什么？",
    answer: "把配置、首包和最终协商结果放在一起看。一次 SMTP 实验里，双方都把混合组排在首位，服务端的选择策略却让相同的首包走向了两种结果。",
    lead: "smtp-starttls-hybrid-offer",
    evidence: "查看两种协商结果",
    references: [["TLS 1.3", "protocols/tls"], ["DTLS", "protocols/dtls"], ["SSH", "protocols/ssh"], ["IKEv2", "protocols/ikev2"]],
    practice: [["对比 TLCP 握手时延", "/research/tlcp-benchmark"], ["查看 SMTP 验收样例", "/research/smtp-starttls-hybrid-offer#reproduction"]],
    match: /^(tls-hybrid-binding|ikev2-hybrid|quic-|ssh-hybrid|pq-owe|edhoc-|java-tls-|java-ssh-|dtls-|postgresql-|smtp-|tlcp-)/,
  },
  {
    id: "algorithms", title: "算法与实现",
    question: "同一组参数，为什么换个实现就验不过？",
    answer: "先固定公钥、消息原始字节和签名，用同一条用例排查编码差异。涉及远程签名时，还要区分普通消息和外部计算的 μ，检查计算 μ 时绑定的公钥是否已经轮换。",
    lead: "mldsa-external-mu-key-binding",
    evidence: "查看远程签名换钥实验",
    references: [["ML-KEM", "algorithms/ml-kem"], ["ML-DSA", "algorithms/ml-dsa"], ["SLH-DSA", "algorithms/slh-dsa"], ["NGCC", "resources/ngcc"]],
    practice: [["复现 ML-DSA 普通消息验签", "/pqc-practice/index.html?algorithm=ml-dsa&variant=65#replay"], ["运行 ML-KEM 封装", "/pqc-practice/index.html?algorithm=ml-kem&variant=768"], ["算法图鉴", "/pqc-arsenal"]],
    match: /^(mlkem-|mldsa-|pretzel-|qruov-|java-mlkem-|slhdsa-|aigis-|hqc-)/,
  },
  {
    id: "certificates", title: "证书与身份",
    question: "连接建立后，对端身份何时才可信？",
    answer: "沿着证书申请、签发和验证的顺序核对身份。在握手后认证的场景中，记录客户端出示证书、签名验证完成以及业务获得授权的先后顺序。",
    lead: "tls-post-handshake-client-identity",
    evidence: "查看握手后认证实验",
    references: [["X.509", "protocols/x509"], ["CMP", "protocols/cmp"], ["ACME", "protocols/acme"], ["CMS", "protocols/cms"]],
    practice: [["申请实验用证书", "/naiwa-certificate"], ["逐字段读证书", "/naiwa-certificate/fields"], ["验证证书签名", "/naiwa-certificate/verify"]],
    match: /^(pqc-certificate-|ssh-composite-|cmp-|tls-post-handshake-|x509-|cert-|acme-)/,
  },
  {
    id: "migration", title: "迁移与运维",
    question: "入口完成升级，回源和旧连接呢？",
    answer: "把一次请求经过的链路分段记录。逐跳核查实际协商结果，分开检查新建、恢复和换钥后的连接，再对照组件版本与迁移清单。",
    lead: "tls-proxy-two-hops",
    evidence: "查看代理两侧的对照实验",
    references: [["迁移资料", "resources/pqc-migration"], ["协议工程", "resources/protocol-engineering"], ["迁移政策", "policies"]],
    practice: [["核对组件支持", "/tracking/products"], ["比较性能数据", "/tracking/performance"], ["追踪 TLS 进展", "/topics/tls"]],
    match: /^(external-psk|tls-keyupdate|qkd-|ikev2-ppk|cadi-|fips-|tls-hybrid-ticket|tls-provider|tls-proxy|ssh-rekey|tls-async|tls-psk)/,
  },
] as const;

export function fieldFor(slug: string) {
  return fields.find(field => field.match.test(slug))
    ?? fields[/cert|identity|signature-chain/.test(slug) ? 2
      : /dsa|kem|hash|lattice/.test(slug) ? 1
      : /tls|ssh|ike|quic/.test(slug) ? 0 : 3];
}
