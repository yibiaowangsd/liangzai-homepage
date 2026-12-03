/* eslint-disable @next/next/no-img-element -- local editorial cutouts have known sizes */
import Link from "next/link";
import StoryImage from "../news/StoryImage";
import { coreCategories, formatEditionDate, getFeaturedNews } from "../news/news-api";
import { newsListingHref, newsStoryHref } from "../news/navigation";
import { isEditionDate } from "../news/calendar";
import "./Paper.css";

export default async function Paper() {
  const edition = await getFeaturedNews(coreCategories.length, AbortSignal.timeout(2500)).catch(() => null);
  const date = isEditionDate(edition?.edition_date) ? edition.edition_date : undefined;
  const editionHref = newsListingHref({ page: 1, date });
  const [lead, ...briefs] = edition?.data.slice(0, 5) ?? [];
  return (
    <main id="main-content" className="world-paper" lang="zh-CN">
      <div className="paper-sheet">
        <header className="paper-masthead">
          <p className="paper-clock"><time dateTime="08:10">08:10</time><span>晨报出版时间 · UTC+8</span></p>
          <div className="paper-name">
            <p>量仔与奶蛙 · 每日编辑部</p>
            <h1>晨间小报</h1>
            <p lang="en">THE MORNING EDITION</p>
          </div>
          <div className="paper-edition">
            <span>最近一期</span>
            {date ? <time dateTime={date}>{formatEditionDate(date)}</time> : <strong>最新日期暂不可用</strong>}
            <Link href={editionHref}>查阅完整简报 <span aria-hidden="true">↗</span></Link>
          </div>
        </header>
        <nav className="paper-index" aria-label="小报版面">
          <a href="#paper-front">A1 <strong>头版</strong></a>
          <a href="#paper-briefs">A2 <strong>编辑短讯</strong></a>
          <a href="#paper-supplement">B1 <strong>随报附页</strong></a>
          <a href="#paper-weekend">B2 <strong>文娱版</strong></a>
        </nav>
        <div className="paper-columns">
          <section className="paper-front" id="paper-front" aria-labelledby="paper-front-title">
            <div className="paper-section-name"><h2 id="paper-front-title">本期头版</h2><span>01 / 新闻</span></div>
            {lead ? (
              <article className="paper-lead">
                <p className="paper-byline">精选<span aria-hidden="true"> · </span>{lead.source_name || "量仔编辑部"}</p>
                <h3><Link href={newsStoryHref(lead.slug, editionHref)}>{lead.title}</Link></h3>
                <figure className="paper-cover"><StoryImage item={lead} eager /></figure>
                {lead.summary && <p className="paper-lede">{lead.summary}</p>}
                <Link className="paper-read" href={newsStoryHref(lead.slug, editionHref)}>翻到正文 <span aria-hidden="true">→</span></Link>
              </article>
            ) : (
              <article className="paper-hold">
                <img src="/assets/naiwa/read.webp" alt="" width="760" height="1140" />
                <div><h3>头版暂未送到</h3><p>小报暂时无法读取新闻。可以去前沿新闻查阅，或翻看这一期的其他版面。</p>
                  <Link className="paper-read" href="/news">打开前沿新闻 <span aria-hidden="true">→</span></Link></div>
              </article>
            )}
          </section>

          <section className="paper-briefs" id="paper-briefs" aria-labelledby="paper-briefs-title">
            <div className="paper-section-name"><h2 id="paper-briefs-title">编辑短讯</h2><span>02 / 快读</span></div>
            {briefs.length ? (
              <ol className="paper-wire">{briefs.map((item, index) => (
                <li key={item.slug}>
                  <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                  <div>{item.source_name && <p>{item.source_name}</p>}
                  <h3><Link href={newsStoryHref(item.slug, editionHref)}>{item.title}</Link></h3></div>
                </li>
              ))}</ol>
            ) : <p className="paper-quiet">更多内容请见完整简报。</p>}
            <Link className="paper-read" href={editionHref}>整版新闻 <span aria-hidden="true">→</span></Link>
          </section>

          <aside className="paper-side" aria-label="附页和实践">
            <section className="paper-supplement" id="paper-supplement" aria-labelledby="paper-supplement-title">
              <p className="paper-stamp">本期附页 <span>01</span></p>
              <img src="/assets/naiwa/mail.webp" alt="" width="760" height="1140" loading="lazy" />
              <p className="paper-byline">奶CA来信 · 证书工作坊</p>
              <h2 id="paper-supplement-title">一张证书，<br />到底写了什么？</h2>
              <p>跟小量仔读 CSR、看奶CA核对申请，再拆开证书逐字段验签。传统和抗量子路线都能体验。</p>
              <Link className="paper-read" href="/naiwa-certificate">打开证书附页 <span aria-hidden="true">↗</span></Link>
            </section>
            <section className="paper-notebook" aria-labelledby="paper-notebook-title">
              <p className="paper-byline">12:30 · 实验笔记</p>
              <h2 id="paper-notebook-title">纸上学不会？<br />那就跑一遍</h2>
              <p>在浏览器里完成一次真正的密钥封装，或者看看今天的深研记录。</p>
              <Link className="paper-read" href="/pqc-practice">打开密码实验室 <span aria-hidden="true">→</span></Link>
              <Link className="paper-read" href="/research">阅读深度研究 <span aria-hidden="true">→</span></Link>
            </section>
          </aside>
        </div>

        <section className="paper-weekend" id="paper-weekend" aria-labelledby="paper-weekend-title">
          <div className="paper-section-name"><h2 id="paper-weekend-title">报尾 · 喝完奶再走</h2><span>03 / 文娱</span></div>
          <div className="paper-weekend-grid">
            <Link href="/milk-family/naiwa">
              <img src="/assets/naiwa/wave.webp" alt="" width="760" height="1140" loading="lazy" />
              <span><strong>街坊来信：奶蛙</strong><small>和奶蛙打个招呼，看看它在家里负责什么。</small></span><b aria-hidden="true">↗</b>
            </Link>
            <Link href="/storybook">
              <img src="/assets/book-v2/00-cover.webp" alt="" width="1600" height="900" loading="lazy" />
              <span><strong>星际漫游 · 连载绘本</strong><small>十一页插画，加一段睡前旁白。</small></span><b aria-hidden="true">↗</b>
            </Link>
          </div>
        </section>
        <p className="paper-colophon"><span>量仔编辑部 · 线上刊印</span><Link href="/about">认识编辑部 <span aria-hidden="true">↗</span></Link></p>
      </div>
    </main>
  );
}
