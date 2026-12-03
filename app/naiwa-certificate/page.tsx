import type { Metadata } from "next";
import CertificateDesk from "./CertificateDesk";
import "./certificate.css";

export const metadata: Metadata = {
  title: "奶蛙证书签发处 · 量仔与奶蛙",
  description: "向奶CA提交签名申请，领取传统或抗量子证书，跟着奶龙和小量仔逐字段读证、验签。",
  alternates: { canonical: "https://wangyibiao.com/naiwa-certificate" },
};

export default function CertificatePage() {
  return <CertificateDesk />;
}
