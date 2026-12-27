import Link from "next/link";
import { notFound } from "next/navigation";
import PageIntro from "../../experience/PageIntro";
import SaveNote from "../../notebook/SaveNote";
import { fieldFor } from "../../knowledge/fields";
import { archiveView, tagHref, type Search } from "../archive";
import { researchEntries } from "../entries";
import { reproductionFor } from "../reproduction";
import { topicsForStory } from "../../../news/topics.js";
import ResearchOutline from "../ResearchOutline";
import "../research.css";
import "../reproduction.css";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }) {
  const { slug } = await params;
  const entry = researchEntries.find(item => item.slug === slug);
  return { title: `${entry?.title || "研究未找到"} · 深度研究`, description: entry?.subtitle, alternates: { canonical: `https://wangyibiao.com/research/${slug}` } };
}

export default async function ResearchArticle({ params, searchParams }: { params: Params; searchParams: Promise<Search> }) {
  const { slug } = await params;
  const entry = researchEntries.find(item => item.slug === slug);
  if (!entry) notFound();

  const field = fieldFor(entry.slug);
  const guide = reproductionFor(entry);
  const brief = `/research/${entry.slug}/brief`;
  const relatedTopics = topicsForStory({ title: entry.title, summary: entry.subtitle, tags: entry.tags });
  const view = archiveView(researchEntries, await searchParams);
  const { results, suffix } = view.results.includes(entry) ? view : { results: researchEntries, suffix: "" };
  const position = results.indexOf(entry);
  const returnHref = `/research${suffix}#note-${slug}`;
  const outline = [
    { id: "question", title: "问题与结论" }, { id: "process", title: "研究过程" },
    ...entry.sections.map(({ id, title }) => ({ id, title })),
    { id: "reproduction", title: guide.title },
    { id: "sources", title: "原始来源" }, { id: "revisions", title: "修订记录" },
  ];
  const sources = new Map(entry.sources.map(source => [source.id, source.title]));
  function cite(text: string) {
    return text.split(/(\[[\w-]+\])/g).map((fragment, index) => {
      if (index % 2 === 0) return fragment;
      const id = fragment.slice(1, -1);
      const title = sources.get(id);
      return title ? <a className="research-cite" key={index} href={"#source-" + id}
        title={title} aria-label={`来源 ${id} · ${title}`}>{fragment}</a> : fragment;
    });
  }

  return <main id="main-content" className="research-page research-article reading-page">
    <PageIntro
      title={entry.title}
      back={<>
        <Link href={returnHref}>{suffix ? "返回筛选结果" : "全部研究"}</Link>
        <time dateTime={entry.date}>{entry.date}</time>
      </>}
      meta={<>
        <SaveNote href={"/research/" + entry.slug} title={entry.title} />
        <a href="#reproduction">{guide.title}</a>
        <a href={brief} download>下载摘要（Markdown）</a>
      </>}
    >
      <p>{entry.subtitle}</p>
      <p className="research-kicker">{entry.status}</p>
    </PageIntro>
    <div className="research-wrap">
      <div className="research-reading-layout">
        <ResearchOutline items={outline} />
        <article className="research-body">
          <section id="question" className="research-conclusions">
            <h2>{entry.question}</h2>
            <ul>{entry.summary.map(item => <li key={item}>{cite(item)}</li>)}</ul>
            <p className="research-scope"><strong>适用范围</strong>{cite(entry.scope)}</p>
          </section>
          <section id="process">
            <h2>研究过程</h2>
            <ol className="research-process">{entry.process.map(step => <li key={step.title}>
              <h3>{step.title}</h3><p>{cite(step.detail)}</p>
            </li>)}</ol>
          </section>
          {entry.sections.map(section => <section id={section.id} key={section.id}>
            <h2>{section.title}</h2>
            {section.paragraphs?.map(p => <p key={p}>{cite(p)}</p>)}
            {section.bullets && <ul>{section.bullets.map(item => <li key={item}>{cite(item)}</li>)}</ul>}
            {section.table && <div className="research-table-wrap" role="region" aria-label={section.title} tabIndex={0}>
              <table>
                <thead><tr>{section.table.headers.map(h => <th key={h} scope="col">{h}</th>)}</tr></thead>
                <tbody>{section.table.rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{cite(cell)}</td>)}</tr>)}</tbody>
              </table>
            </div>}
            {section.code && <pre tabIndex={0}><code>{section.code}</code></pre>}
          </section>)}
          <section id="reproduction" className="reproduction">
            <h2>{guide.title}</h2>
            <p>{guide.instruction}</p>
            {guide.command && <pre tabIndex={0}><code>{guide.command}</code></pre>}
            <p>{guide.check}</p>
            <div className="reproduction-links">
              {guide.links.map(link => <a key={link.href} href={link.href}>{link.label}</a>)}
            </div>
            {entry.slug === "smtp-starttls-hybrid-offer" && <div className="reproduction-sample">
              <a href="/research/smtp-acceptance" download>下载 SMTP 验收样表 · CSV</a>
              <p>含 24 次正常连接、8 次主机名不匹配的记录和可填写的复测栏。错名时均收到最终 ServerHello，身份验证失败，未记录成功协商组。样例只验证到加密 EHLO/250，未测试邮件投递。</p>
            </div>}
            <div className="reproduction-links">
              <a href={brief} download>下载引用、摘要与复核模板（Markdown）</a>
              <a href={guide.feedback} target="_blank" rel="noreferrer">在 GitHub 反馈或勘误 ↗</a>
            </div>
            <p className="research-scope">GitHub 讨论公开可见。反馈时请写明版本、复测步骤和结果差异，删去密钥、内部地址和业务数据。</p>
          </section>
          <section id="sources">
            <h2>原始来源与版本</h2>
            <ol className="research-sources">{entry.sources.map(source => <li key={source.id} id={`source-${source.id}`} tabIndex={-1}>
              <a href={source.url} target="_blank" rel="noreferrer">[{source.id}] {source.title} ↗</a>
              <p>{source.version}</p><p>{source.note}</p>
            </li>)}</ol>
          </section>
          <section id="revisions">
            <h2>修订记录</h2>
            {entry.revisions.map((revision, i) => <p key={i}><time dateTime={revision.date}>{revision.date}</time> · {revision.detail}</p>)}
            <p className="research-scope">最后更新于 <time dateTime={entry.updated}>{entry.updated}</time></p>
          </section>
          <nav className="research-related" aria-label="相关研究">
            <Link href={`/knowledge#${field.id}`}>知识库 · {field.title}</Link>
            {entry.tags.map(tag => <Link key={tag} prefetch={false} href={tagHref(tag)}>{tag}</Link>)}
          </nav>
          {relatedTopics.length > 0 && <nav className="research-related" aria-label="相关专题">
            <strong>专题追踪</strong>
            {relatedTopics.map(topic => <Link key={topic.slug} href={`/topics/${topic.slug}`}>{topic.name}</Link>)}
          </nav>}
          <nav className="research-next" aria-label="连续阅读">
            <Link href={returnHref}>{suffix ? "返回筛选结果" : "全部研究"} · {position + 1} / {results.length}</Link>
            {[position - 1, position + 1].map(i => results[i] && <Link prefetch={false} key={i} href={`/research/${results[i].slug}${suffix}`}>
              <small>{i < position ? "上一篇" : "下一篇"} · {results[i].date}</small>{results[i].title}
            </Link>)}
          </nav>
        </article>
      </div>
    </div>
  </main>;
}
