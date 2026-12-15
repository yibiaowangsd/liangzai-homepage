export type Step = { title: string; formula: string; detail: string };
export type Parameter = {
  variant: string;
  category: number;
  publicKey: number;
  output: number;
};
export type Algorithm = {
  id: "ml-kem" | "ml-dsa" | "slh-dsa" | "fn-dsa";
  name: string;
  standard: string;
  source: string;
  role: string;
  overview: string;
  principle: string;
  use: string;
  notes: string[];
  flow: Step[];
  defaultVariant: string;
  parameters: Parameter[];
};

// Byte lengths follow FIPS 203 Table 3, FIPS 204 Table 2 and FIPS 205 Table 2.
// Falcon values are illustrative only. They are excluded from lab links.
export const algorithms: Algorithm[] = [
  {
    id: "ml-kem",
    name: "ML-KEM",
    standard: "FIPS 203",
    source: "https://csrc.nist.gov/pubs/fips/203/final",
    role: "密钥封装",
    overview: "一方用对方的公钥封装，得到一段密文和一个共享秘密。另一方收到密文后，用私钥解封装，得到相同的 32 字节秘密。",
    principle: "公钥中的多项式满足带误差的线性关系 t = A·s + e。持有短秘密 s 的一方可以消去主要项，恢复封装时的随机消息。安全性与模格上的带误差学习问题（Module-LWE）有关。",
    use: "在 TLS、SSH 或 VPN 握手中建立共享秘密，后续由协议完成密钥派生和身份认证。",
    notes: [
      "区分输入长度错误和等长密文校验失败。前者应报错，后者走隐式拒绝路径。",
      "审核数论变换（NTT）、压缩、解压及密文比较过程的常数时间实现。",
      "混合握手应按协议规定组合各路共享秘密，并将协商结果绑定到握手记录。",
    ],
    flow: [
      { title: "生成密钥", formula: "t = A·s + e", detail: "从种子展开矩阵 A，采样短向量 s 和误差 e。公钥包含 t 的变换域编码及矩阵种子。" },
      { title: "封装", formula: "(K, r) = G(m ∥ H(ek))", detail: "发送方生成 32 字节随机消息 m，派生共享秘密 K 和随机量 r。用封装公钥 ek 加密 m 后，只发送密文 c。" },
      { title: "解密", formula: "m′ = K-PKE.Decrypt(dk_PKE, c)", detail: "接收方先检查输入，再用内部解密密钥恢复候选消息 m′。" },
      { title: "重算密文", formula: "c′ = K-PKE.Encrypt(ek, m′, r′)", detail: "从候选消息和封装公钥的哈希重新派生 K′ 和 r′，再计算密文 c′。" },
      { title: "隐式拒绝", formula: "c ≠ c′ ⇒ K′ = J(z ∥ c)", detail: "若密文一致，返回候选共享秘密。若不同，使用私有随机值 z 和输入密文派生替代秘密。这一步称为隐式拒绝（Implicit reject）。" },
    ],
    defaultVariant: "768",
    parameters: [
      { variant: "512", category: 1, publicKey: 800, output: 768 },
      { variant: "768", category: 3, publicKey: 1184, output: 1088 },
      { variant: "1024", category: 5, publicKey: 1568, output: 1568 },
    ],
  },
  {
    id: "ml-dsa",
    name: "ML-DSA",
    standard: "FIPS 204",
    source: "https://csrc.nist.gov/pubs/fips/204/final",
    role: "格数字签名",
    overview: "签名方用私钥对消息签名。验证方用公钥、原消息和签名核对消息的来源与完整性。验证时还要确认公钥属于预期的签名方。",
    principle: "ML-DSA 在模格上构造承诺、挑战和响应。签名方反复采样掩码并检查响应的范围，避免通过响应分布泄露私钥。其安全性与 Module-LWE 和短整数解类问题有关。",
    use: "为证书、握手记录或软件更新包签名。需要保密的内容仍须另行加密。",
    notes: [
      "核对签名与验签的上下文字符串、预哈希模式和输入编码。",
      "确认密钥轮换后重新计算与公钥绑定的消息代表 μ。",
      "检查拒绝采样、随机数生成和提示位编码。",
    ],
    flow: [
      { title: "生成密钥", formula: "t = A·s₁ + s₂", detail: "从种子展开矩阵 A，生成短向量 s₁ 和 s₂。公钥包含 t 的高位 t₁ 和矩阵种子。" },
      { title: "生成承诺", formula: "w₁ = HighBits(A·y)", detail: "签名方采样一次性掩码 y，取矩阵乘积的高位作为承诺。" },
      { title: "生成挑战", formula: "c = SampleInBall(H(μ ∥ Encode(w₁)))", detail: "把消息代表 μ 和承诺编码一同哈希，再由哈希结果生成稀疏挑战多项式 c。" },
      { title: "检查响应", formula: "z = y + c·s₁", detail: "若响应、低位修正或提示位数量超界，就丢弃本轮结果并重新采样。" },
      { title: "验签", formula: "w′₁ = UseHint(h, A·z − c·t₁·2ᵈ)", detail: "验证方重建承诺高位并重算挑战哈希，检查响应范数、提示位及哈希是否满足要求。" },
    ],
    defaultVariant: "65",
    parameters: [
      { variant: "44", category: 2, publicKey: 1312, output: 2420 },
      { variant: "65", category: 3, publicKey: 1952, output: 3309 },
      { variant: "87", category: 5, publicKey: 2592, output: 4627 },
    ],
  },
  {
    id: "slh-dsa",
    name: "SLH-DSA",
    standard: "FIPS 205",
    source: "https://csrc.nist.gov/pubs/fips/205/final",
    role: "哈希签名",
    overview: "签名方用一组哈希树对消息摘要签名。验证方根据签名逐层重建树根，最终将它与公钥中的根值比较。签名方无需保存每次使用的叶子编号。",
    principle: "FORS 对摘要签名，WOTS+ 和 Merkle 认证路径逐层认证下层公钥。方案可用 SHA2 或 SHAKE 实现，安全性主要依赖哈希函数的性质。",
    use: "适合希望在格签名之外保留另一条技术路线、并能承担较大签名体积的系统。",
    notes: [
      "检查签名与验签使用的哈希函数族和参数集是否完全一致。",
      "核对各层地址字段和域分离编码，避免不同用途复用同一输入。",
      "在报文、证书链和验证缓冲区中预留完整签名空间。",
    ],
    flow: [
      { title: "消息摘要", formula: "digest = H_msg(R, PK.seed, PK.root, M)", detail: "根据消息随机化值 R、公钥和消息生成摘要，从中提取 FORS 消息、树索引和叶索引。" },
      { title: "FORS", formula: "SIG_FORS → FORS_PK", detail: "摘要选中多棵小树中的叶子。验证方利用签名中的秘密值和认证路径重建 FORS 公钥。" },
      { title: "WOTS+", formula: "WOTS+ 签名 → 哈希链终点", detail: "底层 WOTS+ 对 FORS 公钥签名。验证方从签名中的各个链值继续计算到链末端。" },
      { title: "多层树", formula: "h = d·h′", detail: "每个 XMSS 层都通过认证路径重建这一层的根，上层再对下层根签名，直至顶层。" },
      { title: "验签", formula: "root′ = PK.root ?", detail: "用最终重建出的根与公钥根比较，只有两者一致才通过验证。" },
    ],
    defaultVariant: "128f",
    parameters: [
      { variant: "128s", category: 1, publicKey: 32, output: 7856 },
      { variant: "128f", category: 1, publicKey: 32, output: 17088 },
      { variant: "192s", category: 3, publicKey: 48, output: 16224 },
      { variant: "192f", category: 3, publicKey: 48, output: 35664 },
      { variant: "256s", category: 5, publicKey: 64, output: 29792 },
      { variant: "256f", category: 5, publicKey: 64, output: 49856 },
    ],
  },
  {
    id: "fn-dsa",
    name: "FN-DSA",
    standard: "FIPS 206 · 制定中",
    source: "https://csrc.nist.gov/projects/post-quantum-cryptography/post-quantum-cryptography-standardization",
    role: "紧凑格签名",
    overview: "FN-DSA 基于 Falcon。签名方将消息映射到格空间中的目标点，再利用私钥找到一个靠近目标的格点。验证方检查两者之间的距离是否在规定范围内。",
    principle: "公钥给出多项式的商 h，私钥包含一组 NTRU 格短基。签名方借助短基完成高斯采样，并压缩得到的短向量。",
    use: "研究较小签名对证书链传输和固件更新的影响，同时评估采样精度与实现成本。",
    notes: [
      "检查高斯采样和数值近似误差的控制方式。",
      "评估采样时间与缓存访问是否暴露私钥相关信息。",
      "根据最终标准核对参数、编码和验证要求。",
    ],
    flow: [
      { title: "生成密钥", formula: "fG − gF = q", detail: "短多项式 f、g、F、G 构成私有短基，公钥给出 h = g/f mod q。" },
      { title: "消息映射", formula: "c = HashToPoint(r ∥ M)", detail: "将随机盐 r 和消息 M 映射为环上的目标 c。" },
      { title: "高斯采样", formula: "s₁ + s₂·h = c mod q", detail: "利用快速傅里叶变换和私有短基，采样满足目标关系的短向量。" },
      { title: "压缩", formula: "sig = (r, Compress(s₂))", detail: "只需携带随机盐和分量 s₂ 的压缩编码，验证端能够重建另一分量。" },
      { title: "验签", formula: "s₁ = c − s₂·h mod q", detail: "检查编码合法性，重建 s₁，再检查向量范数是否符合上限。" },
    ],
    defaultVariant: "512",
    parameters: [
      { variant: "512", category: 1, publicKey: 897, output: 666 },
      { variant: "1024", category: 5, publicKey: 1793, output: 1280 },
    ],
  },
];

export function getSelection(algorithm?: string, variant?: string, hash?: string) {
  const item = algorithms.find(candidate => candidate.id === algorithm) ?? algorithms[0];
  const selected = item.parameters.find(row => row.variant === variant)
    ?? item.parameters.find(row => row.variant === item.defaultVariant)!;
  return {
    item,
    selected,
    hash: item.id === "slh-dsa" && hash === "shake" ? "shake" : "sha2",
  };
}

export function selectionQuery({ item, selected, hash }: ReturnType<typeof getSelection>) {
  const query = new URLSearchParams({ algorithm: item.id, variant: selected.variant });
  if (item.id === "slh-dsa") query.set("hash", hash);
  return query.toString();
}
