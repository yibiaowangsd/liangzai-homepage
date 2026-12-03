export const editions = [
  { title: "奶瓶守护员", pose: "wave", color: "#b9d9ca", ink: "#285e57", promise: "愿你守住每一瓶温热的奶，也被好好照顾。", serie: "MILK GUARD" },
  { title: "星夜领读员", pose: "book", color: "#d5d5f0", ink: "#4d4674", promise: "愿你翻过的每一页，都亮起一颗小星星。", serie: "NIGHT READER" },
  { title: "好奇侦察员", pose: "peek", color: "#f5cea8", ink: "#844b32", promise: "愿你带着放大镜，发现生活里藏着的小惊喜。", serie: "TINY EXPLORER" },
] as const;

export type Edition = (typeof editions)[number];
export type Issue = { serial: string; date: string };

export function randomSerial(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  // A positive, fixed-width DER serial prints identically on the two chains and the postcard.
  bytes[0] = (bytes[0] & 0x3f) | 0x40;
  return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
}

export function issueCertificate(): Issue {
  const now = new Date();
  const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map(part => String(part).padStart(2, "0")).join(".");
  return { date, serial: `NW-${randomSerial()}` };
}
