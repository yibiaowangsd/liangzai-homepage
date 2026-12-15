import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import CertificateDesk from "../CertificateDesk";
import { route, stages, type Stage } from "../stages";
import "../certificate.css";

type ServicePageProps = {
  params: Promise<{ stage: string }>;
  searchParams: Promise<{ ref?: string | string[] }>;
};

function isStage(name: string): name is Stage {
  return Object.hasOwn(stages, name) && name !== "apply";
}

export async function generateMetadata({ params }: ServicePageProps): Promise<Metadata> {
  const { stage } = await params;
  if (!isStage(stage)) return {};
  return { title: stages[stage].title + " · 证书实验", description: stages[stage].text, robots: { index: false } };
}

export default async function ServicePage({ params, searchParams }: ServicePageProps) {
  const { stage } = await params;
  if (stage === "souvenir") {
    const { ref } = await searchParams;
    redirect(typeof ref === "string" && /^[a-f0-9]{64}$/i.test(ref) ? route("collect", ref.toLowerCase()) : route("apply"));
  }
  if (!isStage(stage)) notFound();
  return <CertificateDesk key={stage} stage={stage} />;
}
