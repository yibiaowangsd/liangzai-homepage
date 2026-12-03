import type { Metadata } from "next";
import CertificateDesk from "./CertificateDesk";
import "./certificate.css";

export const metadata: Metadata = {
  title: "奶蛙证书签发处 · 量仔与奶蛙",
  description: "写下名字，挑一枚奶蛙邮票，请奶家成员见证，领走一张盖了章的专属纪念证书。",
  alternates: { canonical: "https://wangyibiao.com/naiwa-certificate" },
};

export default function CertificatePage() {
  return <CertificateDesk />;
}
