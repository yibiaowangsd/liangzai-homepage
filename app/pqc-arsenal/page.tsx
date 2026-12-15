import type { Metadata } from "next";
import Link from "next/link";
import PageIntro from "../experience/PageIntro";
import ArsenalLab from "./ArsenalLab";
import "./guide.css";

export const metadata: Metadata = {
  title: "算法图鉴",
  description: "查阅 ML-KEM、ML-DSA、SLH-DSA 与 FN-DSA 的原理、参数和标准，选择参数后在密码实验室验证。",
  alternates: { canonical: "https://wangyibiao.com/pqc-arsenal" },
};

export default async function PqcArsenalPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { algorithm, variant, hash } = await searchParams;
  const id = typeof algorithm === "string" ? algorithm.toLowerCase() : undefined;
  const parameter = typeof variant === "string" ? variant.toLowerCase() : undefined;
  const digest = typeof hash === "string" ? hash.toLowerCase() : undefined;
  return (
    <main id="main-content" className="reading-page algorithm-guide">
      <PageIntro title="算法图鉴" actions={<>
        <Link href="/tracking">技术资料</Link>
        <Link href="/naiwa-certificate">证书实验</Link>
        <a href="/pqc-practice">密码实验室</a>
      </>}>
        <p>比较后量子密码算法的用途与参数，选择一组参数进入实验室。</p>
      </PageIntro>
      <ArsenalLab key={`${id}-${parameter}-${digest}`} algorithm={id} variant={parameter} hash={digest} />
    </main>
  );
}
