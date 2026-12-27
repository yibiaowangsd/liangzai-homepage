export const stages = {
  apply: {
    label: "申请", title: "证书实验",
    text: "提交证书签名请求（CSR），领取 X.509 测试证书，逐项查看字段并验签。",
    note: "申请须知",
    tip: "本站的私有证书颁发机构（CA）只核验申请签名，不核实真实身份。证书仅供实验，请使用测试密钥和可公开的昵称。",
  },
  prepare: {
    label: "准备", title: "准备证书签名请求",
    text: "生成或导入 PKCS#10 请求（CSR），核对申请人、公钥和签名。",
    note: "私钥保管",
    tip: "新生成的私钥只在本页保留。请在刷新或离开前下载每一把私钥。导入已有申请时只粘贴 CSR，切勿填写私钥。",
  },
  submit: {
    label: "提交", title: "核对并提交申请",
    text: "请核对昵称和算法。提交后，签发机构（CA）会收到你的证书签名请求。",
    note: "提交内容",
    tip: "每种算法对应一份 CSR。CA 用请求中的公钥核验申请人的签名，私钥留在本机。",
  },
  issue: {
    label: "签发", title: "签发回执",
    text: "CA 核验申请签名后，分配证书序列号，写入有效期和公钥，再对证书正文签名。",
    note: "保存回执",
    tip: "请保存领取码或收藏本页。任何持码人都能重复下载这批公开证书。领取码无法找回私钥。",
  },
  collect: {
    label: "领取", title: "领取证书",
    text: "凭领取码下载持有人证书和根证书，也可以在浏览器里查看证书字段。",
    note: "文件格式",
    tip: "文件名中的 holder 表示持有人证书，ca 表示根证书。PEM 是文本格式，DER 是二进制格式，同一张证书的两种编码可相互转换。",
  },
  fields: {
    label: "解读", title: "解读证书字段",
    text: "选择一个字段，查看它在 X.509 证书中的位置、取值和作用。",
    note: "阅读顺序",
    tip: "先检查持有人、公钥和有效期，再核对签发者与签名算法。打开字段后，可用左右方向键切换，并展开查看完整字节。",
  },
  verify: {
    label: "验签", title: "验证证书签名",
    text: "重新获取 CA 发布的根证书，核对它与回执中的根证书是否一致，再用根公钥验证签名。",
    note: "验签通过意味着什么",
    tip: "验签通过表示签名与证书正文匹配。判断证书是否可信，还要检查信任链、有效期、密钥用途和吊销状态。",
  },
} as const;

export type Stage = keyof typeof stages;
export const route = (stage: Stage, id = "", profile = "") => "/naiwa-certificate" + (stage === "apply" ? "" : "/" + stage)
  + (id ? "?ref=" + encodeURIComponent(id) + (profile ? "&profile=" + encodeURIComponent(profile) : "") : "");
