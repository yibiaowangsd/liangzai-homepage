import type { Metadata } from "next";
import CertificateDesk from "./CertificateDesk";
import "./certificate.css";

export const metadata: Metadata = {
  title: "证书实验 · 王一彪",
  description: "生成或导入 PKCS#10 证书签名请求，申请 ECDSA P-256 或 ML-DSA-65 证书，逐字段解读 X.509 证书并验签。",
  alternates: { canonical: "https://wangyibiao.com/naiwa-certificate" },
};

export default function CertificatePage() {
  return <CertificateDesk />;
}
