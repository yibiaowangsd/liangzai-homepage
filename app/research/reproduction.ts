import type { ResearchEntry } from "./types";

const repository = "https://github.com/yibiaowangsd/liangzai-homepage";
const experiments = "research/experiments/";
const fileUrl = (path: string) => `${repository}/blob/main/${path}`;
const articleUrl = (slug: string) => `https://wangyibiao.com/research/${slug}`;

type Guide = {
  check: string;
  directory?: string;
  readme?: boolean;
  script?: string;
  command?: string;
  records?: string[];
  section?: string;
};

function lab(day: string, check: string, records: string[], readme = true): Guide {
  const directory = experiments + day;
  return { directory, check, readme, records: records.map(file => directory + "/" + file) };
}

// Only entries with a verified directory use the date-based layout. Some tests
// live elsewhere in the repository, and three articles are designs only.
function standalone(day: string, file: string, check: string, record?: string, section?: string): Guide {
  const guide = lab(day, check, record ? [record] : [], false);
  const script = guide.directory + "/" + file;
  return { ...guide, section, script, command: (file.endsWith(".py") ? "python3 " : "node ") + script };
}

const guides: Record<string, Guide> = {
  "tls-certificate-signature-layers": { ...lab("2026-12-22", "分别核对叶子公钥、CA 签名、握手签名和名称校验。", ["results.csv"]), script: experiments + "2026-12-22/run.py", command: "python3 research/experiments/2026-12-22/run.py", section: "results" },
  "tls-exporter-resumption": { ...lab("2026-12-21", "分别对照当前 ServerHello、票据实际接受和同连接及跨连接的绑定比较。", ["results.csv"]), section: "results" },
  "mtls-directional-cert-compression": { ...lab("2026-12-20", "分别核对两个压缩声明、实际证书消息及严格 mTLS 验证后的 HTTP 结果。", ["results.csv"]),
    script: experiments + "2026-12-20/run.py", command: "python3 research/experiments/2026-12-20/run.py", section: "results" },
  "pqc-intermediate-rollover": { ...lab("2026-12-19",
    "核对每组的完整链、正确预置、旧缓存、恢复发链与名称检查；比较 CSV 中的组号和 Certificate 字节数。", ["results.csv"]),
    script: experiments + "2026-12-19/run.py", command: "python3 research/experiments/2026-12-19/run.py", section: "results" },
  "tls-hybrid-binding-and-downgrade": {
    section: "test-matrix", check: "从十二项测试中选一项，核对前置策略、预期行为和需要保留的握手证据。",
  },
  "ikev2-hybrid-key-epochs-and-fragmentation": {
    section: "negative-tests", check: "按交换轮次标出当前密钥与下一代密钥，再核对七项测试各自的观察点。",
  },
  "external-psk-qkd-tls-lifecycle": {
    section: "test-plan", check: "先区分密钥交付、对端身份和业务授权，再逐项核对矩阵中的预期状态。",
  },
  "quic-pqc-flight-budget-and-address-validation": standalone("2026-11-14", "budget.py",
    "先保存原始结果，脚本会重写结果文件。逐行比较九组未验证地址的发送额度与缺口。", "budget-results.json"),
  "tls-keyupdate-pqc-compromise-recovery": standalone("2026-11-15", "keyupdate.py",
    "核对离线派生的各代输出，区分旧秘密的确定性后继与引入新输入的情形。", "results.json"),
  "ssh-hybrid-byte-contract-and-session-binding": standalone("2026-11-16", "ssh_binding.py",
    "复算 26 项序列化检查，比较初次交换和重键时使用的会话标识。", "results.json"),
  "pqc-certificate-compression-resource-and-cache-boundaries": lab("2026-11-17",
    "记录 zlib 版本，比较 16 项合成样本检查和压缩前后的长度。", ["results.json"]),
  "mlkem-implicit-rejection-and-protocol-error-boundaries": standalone("2026-11-18", "mlkem_boundary.py",
    "确认本机 OpenSSL 支持对应参数集，核对 24 项检查的返回状态、输出长度与相等性。", "results.json"),
  "qkd-key-pool-budget-and-outage": standalone("2026-11-19", "pool.py",
    "核对三种供给曲线的总量，再比较未获准数量是否依次为 0、0、500。", undefined, "model"),
  "ikev2-ppk-rotation-and-sa-lineage": standalone("2026-11-20", "ppk-lineage.mjs",
    "检查十项模型断言，再对照不同 SA 在重键后继承的密钥代次。", undefined, "model"),
  "pq-owe-management-frame-budget": standalone("2026-11-21", "budget.mjs",
    "对照公开长度，复算扣除 radiotap 后的帧大小、剩余预算和理论空口时间。", "result.json"),
  "edhoc-kem-auth-exporter-transcript-boundary": standalone("2026-11-22", "exporter-baseline.mjs",
    "先复核 RFC 9529 的经典向量和六项断言。KEM 草案中的握手仍需单独验证。", undefined, "baseline"),
  "cadi-cbom-and-live-tls-evidence": standalone("2026-11-23", "tls-group-probe.py",
    "在隔离回环环境中对照三次握手的配置、实际协商组、证书校验和 HTTP 回应。", "loopback-result.json"),
  "ssh-composite-host-identity-and-fingerprint": {
    ...lab("2026-11-24", "复算两份公开向量的指纹，并核对参与哈希的字节范围。", ["public-key-vectors.json"]),
    script: "tests/ssh-composite-host-identity.test.mjs", command: "node --test tests/ssh-composite-host-identity.test.mjs",
  },
  "pretzel-prepared-key-and-verification-cost": {
    script: "tests/pretzel-verify-cost.test.mjs", command: "node --test tests/pretzel-verify-cost.test.mjs",
    section: "sensitivity", check: "用论文表 7 的数据复算不同命中率下的模型均值，核对成本交叉点。",
  },
  "mldsa-pkcs8-format-and-key-consistency": {
    script: "scripts/check-mldsa-pkcs8-rfc9881.py", section: "matrix",
    command: "python3 scripts/check-mldsa-pkcs8-rfc9881.py rfc9881.txt --go /path/to/go",
    check: "备好 RFC Editor 的 rfc9881.txt、OpenSSL 3.5.9 和 Go 1.27.4。替换 Go 路径后比较六个样本的导入与验签结果。",
  },
  "fips-tls-hybrid-service-boundary": lab("2026-11-27",
    "按说明分别运行握手矩阵和独立 EVP 检查，分开核对两份日志。", ["tls-matrix.log", "kem-service.log"]),
  "tls-hybrid-ticket-cutover": lab("2026-11-28",
    "对照六次回环连接，分别记录进程切换、票据复用和本轮选组。", ["results.txt"]),
  "tls-provider-activation": lab("2026-11-29",
    "用指定构建编译探针，对比加载 provider 前后创建的上下文能否发现和使用新增能力。", ["results.txt"]),
  "java-mlkem-evidence": lab("2026-11-30",
    "记录 Java 与 provider 版本，核对各参数集重导入后的 OID、长度和封装结果。", ["results.txt"]),
  "tls-proxy-two-hops": lab("2026-12-01",
    "分别记录入口与回源的协商组和身份校验，逐段比对结果。", ["observed.txt"]),
  "ssh-rekey-policy-cutover": lab("2026-12-02",
    "在隔离测试机用非 root 账户比较已运行进程重键与新进程建连时实际采用的算法。", ["observed.txt"]),
  "cmp-certconf-digest": lab("2026-12-03",
    "保持 Python 断言开启，逐份比对完整证书摘要、显式算法标识和确认结果。", ["observed.txt"]),
  "tls-async-wakeup-ownership": lab("2026-12-04",
    "对照 Linux 单槽与双槽结果，区分等待任务容量和等待已有任务通知。", ["observed.txt"]),
  "java-tls-named-group": lab("2026-12-05",
    "按说明核对三套运行时，比较最终 ServerHello、两端连接结果和 JFR 字段。", ["observations.txt", "observations-semeru-native.txt"]),
  "tls-psk-historical-group": lab("2026-12-06",
    "对照恢复握手的最终 ServerHello 与会话接口，区分本轮份额和历史组信息。", ["observed.txt"]),
  "java-ssh-mlkem-runtime": lab("2026-12-07",
    "校验依赖后，分别记录 JCA 能力和回环 SSH 的实际密钥交换结果。", ["jca-observations.txt", "observations.txt"]),
  "tls-post-handshake-client-identity": lab("2026-12-08",
    "按说明重复五轮，逐轮比较请求排队、证书验证、Finished 和身份状态。目录内保留全部五轮。", ["trial-1.csv", "SHA256SUMS"]),
  "dtls-hybrid-datagram-budget": lab("2026-12-09",
    "核对 OpenSSL 源码版本，在独立目录输出五轮结果，按数据报预算比较分片。下方链接为首轮，其余四轮见目录。", ["trial-1.csv"]),
  "dtls-cookie-retry-interop": lab("2026-12-10",
    "使用指定的两套实现，在本地 UDP 回环对照首次请求与重试结果。下方链接为首轮，其余四轮见目录。", ["trial-1.jsonl"]),
  "mlkem-correctness-evidence": lab("2026-12-11",
    "在临时副本中重放数值日志，再独立运行跨实现检查，分别比对两份输出。", ["certificate.json", "interop.jsonl"]),
  "postgresql-hybrid-tls-evidence": lab("2026-12-12",
    "只使用临时数据库，按连接对齐服务端组策略、客户端证据和查询结果。", ["results.jsonl"]),
  "qruov-key-cache-budget": lab("2026-12-13",
    "按参数集分别计算首次与缓存命中的传输字节，比较两次独立运行的长度。", ["results.json", "repeat.json"]),
  "smtp-starttls-hybrid-offer": lab("2026-12-14",
    "固定 OpenSSL 3.5.10，按首包份额、接收策略与主机名复跑八组场景，每组四次。逐行比较协商、身份和加密 EHLO/250。", ["results.jsonl"]),
  "mldsa-external-mu-key-binding": lab("2026-12-15",
    "用临时密钥独立运行两次，对照原文验签与外部 μ 验签，核对换钥后的差异。", ["result.txt"]),
};

export function reproductionFor(entry: ResearchEntry) {
  const known = Object.hasOwn(guides, entry.slug);
  const guide: Guide = known ? guides[entry.slug] : { check: "对照文中研究过程与原始资料，逐项核对结论的适用条件。" };
  const links: { label: string; href: string }[] = [];
  // New articles can cite their own evidence before a curated guide is available.
  if (!known) {
    for (const source of entry.sources) {
      if (source.url.startsWith(repository + "/tree/main/") || source.url.startsWith(repository + "/blob/main/"))
        links.push({ label: source.title, href: source.url });
    }
  }
  if (guide.directory) {
    links.push({ label: "实验目录", href: `${repository}/tree/main/${guide.directory}` });
    if (guide.readme) links.push({ label: "环境与步骤", href: fileUrl(guide.directory + "/README.md") });
  }
  if (guide.script) links.push({ label: "复核脚本", href: fileUrl(guide.script) });
  for (const record of guide.records ?? []) links.push({ label: record.split("/").pop()!, href: fileUrl(record) });
  const section = entry.sections.find(s => s.id === guide.section);
  if (section) links.push({ label: section.title, href: "#" + section.id });
  const executable = Boolean(guide.script || guide.directory);
  const feedback = new URLSearchParams({
    template: "reproduction.md", title: `[${executable ? "复测" : "方案复核"}] ${entry.slug} · ${entry.updated}`,
  });
  return {
    title: executable ? "复现与反馈" : known ? "方案复核与反馈" : "资料复核与反馈",
    instruction: !known ? "复核时请以文中列出的版本和环境为准。" : guide.command ? "在仓库根目录的隔离副本中运行" : executable
      ? "先按「环境与步骤」准备隔离环境并运行实验。" : "本文提供研究方案，暂无公开复测脚本。",
    command: guide.command, check: guide.check, links,
    feedback: `${repository}/issues/new?${feedback}`,
  };
}

export function researchBrief(entry: ResearchEntry) {
  const guide = reproductionFor(entry);
  const url = articleUrl(entry.slug);
  const citation = `王一彪. [${entry.title}](${url}). ${entry.date}（修订于 ${entry.updated}）.`;
  return [
    "# " + entry.title, citation, entry.status,
    "## " + entry.question, entry.summary.map(item => "- " + item).join("\n"),
    "## 证据边界", entry.scope,
    "## " + guide.title, guide.instruction,
    ...(guide.command ? ["```sh\n" + guide.command + "\n```"] : []),
    guide.check,
    ...guide.links.map(link => `[${link.label}](${new URL(link.href, url)})`),
    ...(entry.slug === "smtp-starttls-hybrid-offer" ? ["[SMTP 验收样表 CSV](https://wangyibiao.com/research/smtp-acceptance)"] : []),
    "## 我的复核记录", "- 日期与版本\n- 环境或资料版本\n- 前提与步骤\n- 预期与观察\n- 差异与待验证项",
    `[在 GitHub 反馈](${guide.feedback})。公开提交前请移除敏感信息。`,
    "## 原始来源", ...entry.sources.map(source => `[${source.id}] [${source.title}](${source.url}) · ${source.version}`), "",
  ].join("\n\n");
}
