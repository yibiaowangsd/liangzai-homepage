import type { Metadata } from "next";
import CertificateDesk from "./CertificateDesk";
import "./certificate.css";

export const metadata: Metadata = {
  title: "奶蛙证书签发处 · 量仔与奶蛙",
  description: "领取奶蛙纪念图和可独立验签的 X.509 证书，在本机签发 ECDSA P-256 与 ML-DSA-65 两套证书链。",
  alternates: { canonical: "https://wangyibiao.com/naiwa-certificate" },
};

export default function CertificatePage() {
  return <CertificateDesk />;
}
