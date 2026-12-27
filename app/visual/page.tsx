import type { Metadata } from "next";
import { chapterFor } from "./chapters";
import VisualBook from "./VisualBook";
import "./visual.css";

export const metadata: Metadata = {
  title: "图解密码学 · 王一彪",
  description: "从斯巴达密码棒、凯撒移位到现代密码学，用十二段交互动画看懂取模、异或、曲线加法、数字签名和后量子密钥封装。",
};

export default async function VisualPage({ searchParams }: {
  searchParams: Promise<{ chapter?: string | string[] }>;
}) {
  const { chapter } = await searchParams;
  return <VisualBook initial={chapterFor(typeof chapter === "string" ? chapter : undefined).id} />;
}
