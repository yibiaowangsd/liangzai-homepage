export const stages = {
  apply:    { label: "登记", title: "向奶CA申请证书", text: "给自己的签名公钥办一张昵称证书。先选证书类型，再准备申请书。", cast: "奶CA", image: "/assets/naiwa-post/ca-v1.webp", pose: "wave", tip: "昵称会写进可以分享的证书，填一个你愿意公开的名字。本站私有 CA 签发的昵称证书有效期为 30 天。" },
  prepare:  { label: "制单", title: "准备你的签名申请书", text: "先看 PKCS#10 申请书的格式，再生成或导入自己的 CSR，点开图中的字段就能查看原值。", cast: "奶钥匙", image: "/assets/naiwa/key.webp", pose: "key", tip: "在这里生成钥匙时，先下载并保管好每一把私钥，再去投递。刷新会清除尚未保存的私钥；使用自己的 CSR 时只粘贴申请书。" },
  submit:   { label: "投递", title: "把 CSR 交给奶CA", text: "核对申请书上的昵称和算法。确认投递后，奶CA会用申请书里的公钥检查你的签名。", cast: "奶信使", image: "/assets/naiwa/mail.webp", pose: "mail", tip: "信封里只有 CSR。里面的签名让奶CA检查申请是用对应私钥签出来的。双证书会寄出两份申请。" },
  issue:    { label: "签发", title: "查看奶CA签发回执", text: "奶CA核验申请签名后，分配序列号、写入有效期与公钥，并用对应的 CA 私钥签发。", cast: "奶CA", image: "/assets/naiwa-post/ca-v1.webp", pose: "peek", tip: "保存领取码或收藏当前网址。凭码可以再次领取公开证书；私钥只保存在你自己手里。" },
  collect:  { label: "领证", title: "领取你的奶证书", text: "选择 .pem 或 .cert，下载持有人证书和对应的奶CA根证书。凭领取码可以再次取件。", cast: "奶证书", image: "/assets/naiwa-post/scroll-v1.webp", pose: "ask", tip: "文件名里的 holder 表示你的证书，ca 表示奶CA根证书。选择 .cert 可以拿到二进制文件，同一张证书换个格式，指纹也一样。" },
  fields:   { label: "读证", title: "和小量仔逐字段读证", text: "把领到的证书铺开来看。点选证面上的字段，小量仔会拿它的真实值讲给你听。", cast: "小量仔", image: "/assets/characters-v2/arsenal-liangzai-clean.webp", pose: "book", tip: "可以先点正中的持有人，再点底部的奶CA签名。想看公钥或签名的完整字节，就在讲解里展开十六进制值。" },
  verify:   { label: "验签", title: "验证奶CA的签名", text: "从奶CA的根证书发布地址重新取根，用它的公钥验证你手中的证书正文和签名。", cast: "奶签名", image: "/assets/naiwa-post/seal-v1.webp", pose: "read", tip: "验签通过说明签名与正文匹配。使用证书时还要检查时间、用途，以及你是否信任签发它的奶CA。" },
  souvenir: { label: "纪念", title: "给奶蛙纪念证盖章", text: "挑一枚称号邮票，请奶家成员见证，把今天办证的纪念图带走。", cast: "奶蛙", image: "/assets/naiwa/wave.webp", pose: "sit", tip: "纪念图可以分享。用于验签的证书文件，可以回到领证柜台凭码下载。" },
} as const;
export type Stage = keyof typeof stages;
export const route = (stage: Stage, id = "", profile = "") => "/naiwa-certificate" + (stage === "apply" ? "" : "/" + stage)
  + (id ? "?ref=" + encodeURIComponent(id) + (profile ? "&profile=" + encodeURIComponent(profile) : "") : "");
