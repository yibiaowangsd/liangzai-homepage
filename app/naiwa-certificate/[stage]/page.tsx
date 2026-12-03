import { notFound } from "next/navigation";
import CertificateDesk from "../CertificateDesk";
import { stages, type Stage } from "../stages";
import "../certificate.css";

export default async function ServicePage({ params }: { params: Promise<{ stage: string }> }) {
  const { stage } = await params;
  if (!Object.hasOwn(stages, stage) || stage === "apply") notFound();
  return <CertificateDesk key={stage} stage={stage as Stage} />;
}
