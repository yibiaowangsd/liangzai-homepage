import type { Metadata } from "next";
import Link from "next/link";
import PageIntro from "../experience/PageIntro";
import SaveNote from "../notebook/SaveNote";
import { researchEntries } from "../research/entries";
import { fields, fieldFor } from "./fields";
import "./knowledge.css";

export const metadata: Metadata = {
  title: "密码工程知识库 · 王一彪",
  description: "按协议、算法、证书和迁移问题查阅研究记录、标准资料与可复现实验。",
  alternates: { canonical: "https://wangyibiao.com/knowledge" },
};

const chapters = fields.map(field => ({
  field, entries: researchEntries.filter(entry => fieldFor(entry.slug) === field),
}));

export default function Knowledge() {
  return <main id="main-content" className="knowledge reading-page">
    <PageIntro title="密码工程知识库" actions={<>
      <Link href="/tracking/algorithms">技术资料</Link>
      <Link href="/topics">专题追踪</Link>
      <Link href="/notebook">研究手记</Link>
    </>} />
    <div className="knowledge-body">
      <aside>
        <nav id="knowledge-index" aria-label="知识库目录">
          {chapters.map(({ field, entries }) => <a key={field.id} href={"#" + field.id}>
            {field.title}<span>{entries.length} 篇</span>
          </a>)}
        </nav>
        <form role="search" action="/research#research-archive">
          <input type="search" name="q" aria-label="搜索研究全文" placeholder="搜索研究全文" maxLength={100} required />
          <button type="submit">搜索</button>
        </form>
      </aside>
      <div>
        {chapters.map(({ field, entries }, i) => (
          <section key={field.id} id={field.id} aria-labelledby={field.id + "-title"}>
            <header>
              <p><span>{String(i + 1).padStart(2, "0")}</span>{field.title}</p>
              <SaveNote href={"/knowledge#" + field.id} title={field.question} />
            </header>
            <h2 id={field.id + "-title"}>{field.question}</h2>
            <p>{field.answer}</p>
            <Link className="knowledge-lead" prefetch={false} href={"/research/" + field.lead}>{field.evidence}</Link>
            <dl>
              <div><dt>技术资料</dt><dd>
                {field.references.map(([name, path]) => <Link key={path} href={"/tracking/" + path} prefetch={false}>{name}</Link>)}
              </dd></div>
              <div><dt>实验与工具</dt><dd>
                {field.practice.map(([name, path]) => <a key={path} href={path}>{name}</a>)}
              </dd></div>
            </dl>
            <details>
              <summary>相关研究 <span>{entries.length} 篇</span></summary>
              <ul>{entries.map(entry => <li key={entry.slug}>
                <Link prefetch={false} href={"/research/" + entry.slug}>
                  <time dateTime={entry.date}>{entry.date}</time>{entry.title}
                </Link>
              </li>)}</ul>
            </details>
            <a className="knowledge-back" href="#knowledge-index">返回目录 ↑</a>
          </section>
        ))}
      </div>
    </div>
  </main>;
}
