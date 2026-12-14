import type { Metadata } from "next";
import Link from "next/link";
import ModelGallery from "./ModelGallery";
import "./models.css";
import "./milk-models.css";

export const metadata: Metadata = {
  title: "模型鉴赏 · 量仔与奶蛙",
  description: "量仔与奶蛙的独立三维展厅：选择角色、旋转、缩放和切换视角。",
};

export default async function ModelsPage({ searchParams }: {
  searchParams: Promise<{ character?: string | string[] }>;
}) {
  const { character } = await searchParams;
  const mode = character === "naiwa" ? "nailong" : character === "liangzai" ? "liangzai" : "duo";
  return (
    <main id="main-content" className="milk model-gallery-page">
      <header className="model-page-heading">
        <div><p><i>Showroom,</i>模型鉴赏 · 角色展厅</p><h1>量仔，与奶蛙</h1></div>
        <p>两位伙伴，一次近距离的相遇。<br />选择伙伴与视角，探索每一处细节。</p>
      </header>
      <ModelGallery key={mode} initialMode={mode} />
      <footer className="model-page-footer">
        <p>模型鉴赏之外，还有他们的故事。</p>
        <Link href="/archive#liangzai">阅读量仔小传</Link>
        <Link href="/archive#naiwa">读奶蛙的档案</Link>
        <Link href="/storybook">打开星际漫游</Link>
      </footer>
    </main>
  );
}
