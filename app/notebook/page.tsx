import Link from "next/link";
import PageIntro from "../experience/PageIntro";
import Notebook from "./Notebook";
import "./notebook.css";

export const metadata = {
  title: "研究手记 · 王一彪",
  description: "在当前浏览器记录问题、判断和验证计划，整理研究资料。",
  robots: { index: false },
};

export default function NotebookPage() {
  return <main id="main-content" className="reading-page notebook">
    <PageIntro title="研究手记" actions={<>
      <Link href="/knowledge">知识库</Link>
      <Link href="/research">研究记录</Link>
    </>}>
      <p>记录想验证的问题，留下判断依据和下一步实验。</p>
    </PageIntro>
    <Notebook />
  </main>;
}
