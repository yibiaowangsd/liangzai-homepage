import type { Metadata } from "next";
import { chapterFor } from "./chapters";
import VisualBook from "./VisualBook";
import "./visual.css";

export const metadata: Metadata = {
  title: "图解密码学 · 王一彪",
  description: "从斯巴达密码棒、凯撒移位到现代密码学，动手转字盘、做异或、画曲线、验证数字签名，算一算后量子密钥封装里的多项式。",
};

export default async function VisualPage({ searchParams }: {
  searchParams: Promise<{ chapter?: string | string[] }>;
}) {
  const { chapter } = await searchParams;
  return <VisualBook initial={chapterFor(typeof chapter === "string" ? chapter : undefined).id} />;
}
