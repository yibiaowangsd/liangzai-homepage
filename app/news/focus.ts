// Only inspect public listing text. The expression and follow-up question for
// each direction stay together so a match is a reading prompt, never a verdict.
export const interests = [
  {
    id: "tls", label: "TLS 与 TLCP",
    pattern: /\b(?:TLCP|(?:start|d|m)?TLS|QUIC|Tongsuo)(?![a-z])|铜锁/i,
    question: "客户端声明的算法和最终协商结果一致吗？",
    href: "/knowledge#protocols",
  },
  {
    id: "exchange", label: "SSH 与 IKE",
    pattern: /\b(?:(?:open)?SSH|IKE(?:v?[12])?|IPsec|strongSwan)(?![a-z])/i,
    question: "首次建连和后续换钥是否都走了预期的密钥交换流程？",
    href: "/knowledge#protocols",
  },
  {
    id: "pqc", label: "算法与实现",
    pattern: /(?:ML[- ]?(?:KEM|DSA)|SLH[- ]?DSA|FN[- ]?DSA|AIGIS\+?|HQC|NGCC|PQMagic|liboqs|SQIsign|FIPS\s*20[345]|密码算法|公钥征集|格密码|全同态|\bFHE\b)/i,
    question: "算法版本和参数集能否用同一组公开测试向量复核？",
    href: "/knowledge#algorithms",
  },
  {
    id: "pki", label: "证书与信任",
    pattern: /证书|信任链|X\.?509|\b(?:(?:web)?PKI|ACME|CSR|certificates?)\b/i,
    question: "变化涉及证书签发、证书链验证，还是握手时的身份认证？",
    href: "/knowledge#certificates",
  },
  {
    id: "migration", label: "迁移与标准",
    pattern: /抗量子迁移|后量子迁移|密码迁移|密码敏捷|密码资产|混合部署|草案|标准化|\b(?:RFC|IETF|ETSI|NIST|FIPS|migration)(?![a-z])/i,
    question: "哪些要求已经生效，哪些还需等到草案定稿或实现发布？",
    href: "/knowledge#migration",
  },
  {
    id: "qkd", label: "量子密钥分发",
    pattern: /\bQKD\b|量子密钥分发|量子密钥池/i,
    question: "密钥池的余量够支撑高峰期的连接请求吗？",
    href: "/research/qkd-key-pool-budget-and-outage",
  },
];

export type FocusSettings = { directions: string[]; keyword: string };
export type FocusStory = { title: string; summary: string | null; slug: string };

export function readFocus(raw: string | null): FocusSettings {
  try {
    const value = JSON.parse(raw || "{}");
    return {
      directions: interests.map(item => item.id).filter(id => Array.isArray(value?.directions) && value.directions.includes(id)),
      keyword: typeof value?.keyword === "string" ? value.keyword.trim().slice(0, 32) : "",
    };
  } catch {
    return { directions: [], keyword: "" };
  }
}

export function matchFocus(item: FocusStory, settings: FocusSettings) {
  for (const source of ["title", "summary"] as const) {
    const text = (item[source] || "").normalize("NFKC").replace(/[‐‑–−]/g, "-");
    // Custom keywords are literal substrings, never compiled as user regexes.
    const keyword = settings.keyword.normalize("NFKC").replace(/[‐‑–−]/g, "-");
    if (keyword && text.toLowerCase().includes(keyword.toLowerCase())) {
      return { source, term: keyword, href: "/research", question: "原文中的适用条件和版本是否与你的环境一致？" };
    }
    for (const direction of interests) {
      if (!settings.directions.includes(direction.id)) continue;
      const term = text.match(direction.pattern)?.[0];
      if (term) return { source, term, href: direction.href, question: direction.question };
    }
  }
  return null;
}

// Keep the editor's order inside each group. A story is only ever listed once.
export function rankFocus<T extends FocusStory>(stories: T[], settings: FocusSettings) {
  const score = { title: 2, summary: 1, none: 0 };
  return stories.map(item => ({ item, match: matchFocus(item, settings) }))
    .sort((a, b) => score[b.match?.source || "none"] - score[a.match?.source || "none"]);
}
