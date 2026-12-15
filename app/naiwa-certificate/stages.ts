export const stages = {
  apply: {
    label: "申请", title: "证书实验",
    text: "申请一张 X.509 签名证书，查看证书字段，再用根证书中的公钥验签。",
    note: "实验范围",
    tip: "本站私有 CA 只核验申请签名，不核实真实身份。证书有效期最长 30 天，仅供实验。请使用测试密钥和可以公开的昵称。",
  },
  prepare: {
    label: "准备", title: "准备证书签名请求",
    text: "生成或导入 PKCS#10 请求（CSR），查看申请人、公钥和签名。",
    note: "私钥保管",
    tip: "如果在浏览器里生成密钥，请在离开或刷新本页前保存每一把私钥。导入已有申请时，只需粘贴 CSR，切勿填写私钥。",
  },
  submit: {
    label: "提交", title: "核对并提交申请",
    text: "确认昵称和算法后，将 CSR 提交给签发机构（CA）。",
    note: "提交内容",
    tip: "每种算法对应一份 CSR。CA 用请求中的公钥核验申请人的签名，私钥留在本机。",
  },
  issue: {
    label: "签发", title: "签发回执",
    text: "CA 核验申请签名后，分配证书序列号，写入有效期和公钥，再对证书正文签名。",
    note: "保存回执",
    tip: "请保存领取码或收藏本页。持码人可以重复下载这批公开证书，无法通过领取码找回私钥。",
  },
  collect: {
    label: "领取", title: "领取证书",
    text: "下载持有人证书及对应的根证书，也可以在线查看每个字段。",
    note: "文件格式",
    tip: "文件名中的 holder 表示持有人证书，ca 表示根证书。PEM 是文本格式，DER 是二进制格式，同一张证书的两种编码可相互转换。",
  },
  fields: {
    label: "解读", title: "解读证书字段",
    text: "点选字段，查看它在 X.509 证书中的位置、取值和作用。",
    note: "阅读顺序",
    tip: "先检查持有人、公钥和有效期，再核对签发者与签名算法。打开字段后，可用左右方向键切换，并展开查看完整字节。",
  },
  verify: {
    label: "验签", title: "验证证书签名",
    text: "重新获取 CA 发布的根证书，核对它与回执中的根证书是否一致，再用根公钥验证签名。",
    note: "如何理解结果",
    tip: "验签通过表示签名与证书正文匹配。判断证书是否可信，还要检查信任链、有效期、密钥用途和吊销状态。",
  },
} as const;

export type Stage = keyof typeof stages;
export const route = (stage: Stage, id = "", profile = "") => "/naiwa-certificate" + (stage === "apply" ? "" : "/" + stage)
  + (id ? "?ref=" + encodeURIComponent(id) + (profile ? "&profile=" + encodeURIComponent(profile) : "") : "");
