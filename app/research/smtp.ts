const groupNames = { "11ec": "X25519MLKEM768", "001d": "X25519" };
const policies = {
  hybrid_tier: "混合单列优先",
  same_tier: "混合与经典同层",
  classic_only: "只允许 X25519",
};

type Group = keyof typeof groupNames;
type Trial = {
  policy: keyof typeof policies;
  trial: number;
  hostname: "correct" | "wrong";
  groups: Group[][];
  shares: Group[][];
  clienthello_bytes: number[];
  hrr: number;
  final_serverhello: number;
  selected: "x25519mlkem768" | "x25519" | null;
  verify_error: number | null;
  client_status: number;
  server_status: number;
  smtp250: boolean;
};

function names(groups: Group[]) {
  return groups.map(group => groupNames[group]).join(" + ");
}

function line(cells: (string | number)[]) {
  return cells.map(cell => `"${String(cell).replaceAll('"', '""')}"`).join(",");
}

// Each row refers to one line of the public loopback fixture. Keep failed
// connections distinct from a successfully negotiated classical group.
export function smtpAcceptanceCsv(jsonl: string) {
  const header = line([
    "results.jsonl 行号", "组内序号", "接收端策略", "客户端校验名", "初始支持组", "首包份额",
    "首个 ClientHello (B)", "HRR 次数", "重试份额", "第二个 ClientHello (B)", "最终 ServerHello 次数",
    "成功协商组", "证书验证", "加密 EHLO/250", "客户端退出码", "服务端退出码",
    "复测环境与版本", "复测 HRR 次数", "复测协商组", "复测证书验证", "复测加密 EHLO/250", "差异与证据",
    "样例环境", "适用范围", "原始记录",
  ]);
  const rows = jsonl.trim().split(/\r?\n/).map((text, i) => {
    const trial: Trial = JSON.parse(text);
    const verification = trial.verify_error === 62 ? "主机名不匹配（62）"
      : trial.verify_error !== null ? `失败（${trial.verify_error}）`
      : trial.client_status === 0 ? "通过" : "未确认";
    return line([
      i + 1, trial.trial, policies[trial.policy], trial.hostname === "correct" ? "mx.test" : "wrong.test",
      names(trial.groups[0]), names(trial.shares[0]), trial.clienthello_bytes[0], trial.hrr,
      trial.shares[1] ? names(trial.shares[1]) : "", trial.clienthello_bytes[1] ?? "", trial.final_serverhello,
      trial.selected?.toUpperCase() ?? "未记录", verification, trial.smtp250 ? "成功" : "未成功",
      trial.client_status, trial.server_status, "", "", "", "", "", "",
      "Debian 13 x86-64 / OpenSSL 3.5.10 / TLS 1.3 / ECDSA P-256",
      "本机回环 SMTP STARTTLS 单跳，仅验证到加密 EHLO/250，未测试邮件投递",
      `https://github.com/yibiaowangsd/liangzai-homepage/blob/main/research/experiments/2026-12-14/results.jsonl#L${i + 1}`,
    ]);
  });
  return "\uFEFF" + [header, ...rows].join("\r\n") + "\r\n";
}
