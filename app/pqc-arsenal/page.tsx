import type { Metadata } from "next";
import ArsenalLab from "./ArsenalLab";

export const metadata: Metadata = {
  title: "密码图鉴",
  description: "跟随量仔从零理解 ML-KEM、ML-DSA、SLH-DSA 与 FN-DSA。",
};

export default async function PqcArsenalPage({ searchParams }: {
  searchParams: Promise<{ algorithm?: string; variant?: string }>;
}) {
  const { algorithm, variant } = await searchParams;
  return <ArsenalLab key={`${algorithm}-${variant}`} algorithm={algorithm} variant={variant} />;
}
