// Small shared lookup for the standalone lab and the site's quick search.
// General searches still open the full book. An exact topic opens the exercise.
export const visualTopics = [
  ["scytale", "密码棒", "斯巴达密码棒", "下标与置换"],
  ["caesar", "凯撒", "凯撒密码", "凯撒移位", "凯撒移位密码", "模加法", "移位", "取模", "字盘"],
  ["vigenere", "维吉尼亚", "维吉尼亚密码", "周期与加法", "vigenère"],
  ["rotor", "转子", "转子机", "复合映射"],
  ["xor", "异或", "一次一密", "模二加法"],
  ["dh", "密钥交换", "diffiehellman", "模幂"],
  ["rsa", "RSA", "幂与取余", "欧拉函数"],
  ["curve", "椭圆曲线", "曲线", "点加法", "有限域", "模7", "ecc"],
  ["aes", "AES", "aes128", "循环置换", "行移位", "列混合"],
  ["hash", "SHA-256", "sha256", "位旋转", "循环右移"],
  ["signature", "数字签名", "ecdsa", "摘要与验签"],
  ["kem", "ML-KEM", "mlkem", "后量子密钥封装", "多项式环", "多项式"],
];

export function visualTopic(query) {
  const key = query.normalize("NFKC").toLowerCase().replace(/[\s_‐‑‒–—-]+/gu, "");
  if (!key) return null;
  const topic = visualTopics.find(labels => labels.includes(key));
  return topic ? { href: "/visual?chapter=" + topic[0], name: topic[1] } : null;
}
