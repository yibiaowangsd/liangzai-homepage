import Link from "next/link";
import { Suspense } from "react";
import { MotionSurface } from "./experience/Motion";
import HomeDispatch from "./studio/HomeDispatch";
import FamilyRollCall from "./milk/FamilyRollCall";
import NaiwaAsks from "./milk/NaiwaAsks";
import DayChoreo from "./milk/DayChoreo";
import { familyMembers } from "./milk/family-members";
import { getSiteLanguage } from "./i18n/site-language";
import { coreCategories, categoryLabels } from "./news/news-api";
import policy from "../news/edition-policy.json";
import "./milk/home.css";
import "./milk/home-v4.css";
import "./milk/home-pixel.css";

/* Every number on this page is derived from data the site already ships. */
const STATS = [
  { n: Object.keys(policy.categories).length, label: "个新闻栏目" },
  { n: policy.max_per_category, label: "条封顶，每栏只留重点" },
  { n: 9, label: "套算法参数集，浏览器里就能跑" },
  { n: familyMembers.length, label: "位家人，住在这里" },
] as const;

const dayTimes = { morning: "08:10", noon: "12:30", family: "18:00", night: "21:30" } as const;
const dayStops = ["morning", "noon", "family", "night"] as const;

export default async function QuantumHome() {
  const { messages } = await getSiteLanguage();
  const home = messages.home;
  return (
    <MotionSurface className="mk-film">
      <main id="main-content" className="milk mk-home v4" data-active-world="original">
        {/* SECTION: hero */}
        <section className="v4-hero" aria-labelledby="home-title" data-hero>
          <div className="v4-visitors" aria-hidden="true">
            <span className="v4-visitor-lookout" />
            <span className="v4-visitor-wave" />
            <span className="v4-visitor-reader" />
            <span className="v4-visitor-friend" />
            <span className="v4-visitor-sleeper" />
          </div>
          <div className="v4-hero-copy">
            <h1 id="home-title" className="milk-display v4-title">
              <span className="v4-line">抗量子密码，</span>
              <span className="v4-line">从早上 <time dateTime="08:10">8:10</time> 开始</span>
            </h1>
            <p className="v4-sub">我是 Yibiao。每天 08:10，这里更新一份抗量子密码与安全简报；中午，你能在浏览器里跑真算法；傍晚，认识住在这里的 {familyMembers.length} 位家人。</p>
            <div className="v4-cta">
              <Link className="milk-button" data-tone="butter" data-magnetic href="/news">读今天的简报</Link>
              <Link className="milk-link v4-certificate-link" href="/naiwa-certificate">{messages.chrome.destinations["/naiwa-certificate"].name}</Link>
              <a className="milk-link v4-day-link" href="#morning">先看看这一天</a>
            </div>
          </div>
          <div className="v4-hero-naiwa" data-hero-naiwa><NaiwaAsks copy={home.naiwa} /></div>
          <a className="v4-cue" href="#day-plan"><span className="v4-cue-desktop">往下滑，时钟会走</span><span className="v4-cue-mobile">{home.day.label}</span><i aria-hidden="true" /></a>
        </section>

        {/* SECTION: proof strip (count-up) */}
        <section className="v4-proof" aria-label="站点概览" data-proof>
          <ul>{STATS.map(s => <li key={s.label}><strong data-count={s.n}>{s.n}</strong><span>{s.label}</span></li>)}</ul>
        </section>

        {/* SECTION: stage (pinned day, four scenes) */}
        <section className="v4-stage" data-stage aria-label="一天四幕">
          <aside id="day-plan" className="v4-day-clock" aria-labelledby="v4-day-title">
            <div className="v4-clock-track" aria-hidden="true"><i className="v4-clock-disc" /></div>
            <h2 id="v4-day-title">{home.day.label}</h2>
            <div className="v4-clock-display" aria-hidden="true">
              <div className="v4-clock-face">
                <span className="v4-dial-top">12</span><span className="v4-dial-right">3</span>
                <span className="v4-dial-bottom">6</span><span className="v4-dial-left">9</span>
                <img src="/assets/naiwa/wave.webp" width="760" height="1140" alt="" loading="lazy" />
                <i className="v4-hour-hand" /><i className="v4-minute-hand" />
              </div>
              <span className="v4-clock" data-clock>{dayTimes.morning}</span>
            </div>
            <nav aria-labelledby="v4-day-title"><ol className="v4-agenda">
              {dayStops.map(stop => <li key={stop}><Link prefetch={false} href={`#${stop}`} data-clock-stop={stop}>
                <time dateTime={dayTimes[stop]}>{dayTimes[stop]}</time>
                <span>{stop === "family" ? home.rollcall.title : home.day[stop][1]}</span>
              </Link></li>)}
            </ol></nav>
            <div className="v4-clock-track" aria-hidden="true"><i className="v4-clock-disc" /></div>
          </aside>
          <div className="v4-scenes">
            <article className="v4-scene" id="morning" data-scene="0" data-time={dayTimes.morning}><div className="v4-scene-body">
              <header className="v4-masthead">
                <div className="v4-intro">
                  <p className="v4-scene-tag">08:10 · 每日更新</p>
                  <h2 className="milk-display v4-scene-title">每天 08:10，<br />{coreCategories.length} 个栏目各留 {policy.min_per_category} 到 {policy.max_per_category} 条</h2>
                </div>
                <div className="v4-abstract">
                  <p className="v4-motto">{home.hero.title}</p>
                  <p className="v4-scene-lead">不用刷信息流，每个栏目只留值得读的几条，标出重大、重要、关注三档优先级，周五 08:10 再汇总一期周报。</p>
                </div>
              </header>
              <ul className="v4-topics" aria-label="新闻栏目">
                {coreCategories.map(key => <li key={key}><Link href={`/news?category=${key}`}><strong>{categoryLabels[key]}</strong><span>{policy.categories[key].description}</span></Link></li>)}
              </ul>
              <div className="v4-edition">
                <p className="v4-dispatch-label">{home.morning.title}</p>
                <Suspense fallback={<div className="mk-dispatch-empty" role="status"><p>{home.morning.loading}</p></div>}><HomeDispatch /></Suspense>
              </div>
              <div className="v4-scene-footer">
                <p className="v4-more"><Link className="milk-link" href="/news">读完整简报</Link><Link className="milk-link" href="/news/subscribe">订阅日报</Link></p>
                <Link prefetch={false} className="v4-next" href="#noon">12:30 实验室开门</Link>
              </div>
            </div></article>
            <article className="v4-scene" id="noon" data-scene="1" data-time={dayTimes.noon}><div className="v4-scene-body">
              <div className="v4-spread">
                <header className="v4-intro">
                  <p className="v4-scene-tag">12:30 · 实验室</p>
                  <h2 className="milk-display v4-scene-title v4-pre">{home.noon.labTitle}</h2>
                  <p className="v4-scene-lead">不装软件，不上传任何东西。打开实验室，生成密钥，完成封装与解封，再比较双方得到的共享秘密是不是同一把。</p>
                </header>
                <div className="v4-data">
                  <table className="v4-sizes">
                    <caption>三类标准算法，各取常用参数集，对比真实尺寸</caption>
                    <thead><tr><th scope="col">算法</th><th scope="col">用途</th><th scope="col">公钥</th><th scope="col">密文 / 签名</th></tr></thead>
                    <tbody>
                      <tr><th scope="row">ML-KEM-768</th><td>建立共享密钥</td><td>1,184 B</td><td>1,088 B</td></tr>
                      <tr><th scope="row">ML-DSA-65</th><td>数字签名</td><td>1,952 B</td><td>3,309 B</td></tr>
                      <tr><th scope="row">SLH-DSA-128s</th><td>哈希签名</td><td>32 B</td><td>7,856 B</td></tr>
                    </tbody>
                  </table>
                  <p className="v4-scene-lead">迁移的难点藏在这张表里：签名比今天的常见签名大一个数量级，握手包会变大。实验室里可以亲手量一量。</p>
                </div>
                <div className="v4-cta">
                  <a className="milk-button" data-tone="milk" data-magnetic href="/pqc-practice">进入密码实验室</a>
                  <Link className="milk-link" href="/pqc-arsenal">读算法原理</Link>
                  <Link className="milk-link" href="/research">深度研究札记</Link>
                </div>
              </div>
              <Link prefetch={false} className="v4-next" href="#family">18:00 家人到齐</Link>
            </div></article>
            <article className="v4-scene" id="family" data-scene="2" data-time={dayTimes.family}><div className="v4-scene-body">
              <header className="v4-masthead">
                <div className="v4-intro">
                  <p className="v4-scene-tag">18:00 · 家人到齐</p>
                  <h2 className="milk-display v4-scene-title">傍晚，{familyMembers.length} 位家人<br />到齐了</h2>
                </div>
                <div className="v4-abstract">
                  <p className="v4-scene-lead">先认识两位主角：<span className="v4-nb">一个负责量，</span><span className="v4-nb">一个负责守。</span><span className="v4-nb">其余 {familyMembers.length - 2} 位，</span><span className="v4-nb">下面点名。</span></p>
                </div>
              </header>
              <ul className="v4-pair">
                <li data-member="liangzai"><Link href="/archive#liangzai">
                  <img src="/assets/characters-v2/arsenal-liangzai-clean.webp" width="1024" height="1536" alt={home.family.liangzai.alt} loading="lazy" decoding="async" />
                  <span className="v4-pair-name milk-display">量仔<small>什么都要量一量才放心。新闻来源、握手耗时、每一个测试向量，都归他管。</small><em>读量仔小传</em></span>
                </Link></li>
                <li data-member="naiwa"><Link href="/archive#naiwa">
                  <img src="/assets/naiwa/stand.webp" width="760" height="1140" alt={home.family.naiwa.alt} loading="lazy" decoding="async" />
                  <span className="v4-pair-name milk-display">奶蛙<small>话不多，却一步不退。答案出现以前，他抱着奶瓶替大家多撑一会儿。</small><em>看奶蛙的档案</em></span>
                </Link></li>
              </ul>
              <div className="v4-family-links">
                <Link className="v4-certificate-ticket" href="/naiwa-certificate">
                  <span className="v4-ticket-stamp" aria-hidden="true"><img src="/assets/naiwa/mail.webp" width="760" height="1140" alt="" loading="lazy" /></span>
                  <span><strong>{messages.chrome.destinations["/naiwa-certificate"].name}</strong><small>{messages.chrome.destinations["/naiwa-certificate"].description}</small></span>
                </Link>
                <p className="v4-more"><Link className="milk-link" href="/models">旋转查看角色模型</Link></p>
              </div>
              <Link prefetch={false} className="v4-next" href="#night">21:30 睡前故事</Link>
            </div></article>
            <article className="v4-scene" id="night" data-scene="3" data-time={dayTimes.night}><div className="v4-scene-body">
              <div className="v4-spread">
                <header className="v4-intro">
                  <p className="v4-scene-tag">21:30 · 睡前故事</p>
                  <h2 className="milk-display v4-scene-title">夜里，听一个<br />十一页的睡前故事</h2>
                  <p className="v4-scene-lead">《星际漫游》：量仔与奶蛙并肩迎战 <span className="v4-nb">Shor 大魔王</span>。十一页插画，逐页旁白，读完刚好入睡。</p>
                </header>
                <figure className="v4-book">
                  <img className="v4-cover" src="/assets/book-v2/00-cover.webp" width="1600" height="900" alt={home.night.coverAlt} loading="lazy" decoding="async" />
                  <img className="v4-listener" src="/assets/naiwa/book.webp" width="760" height="1140" alt={home.night.listenerAlt} loading="lazy" decoding="async" />
                </figure>
                <div className="v4-cta">
                  <Link className="milk-button" data-tone="butter" data-magnetic href="/storybook">翻开星际漫游</Link>
                  <Link prefetch={false} className="milk-link" href="#milk-family">先去点名</Link>
                </div>
              </div>
            </div></article>
          </div>
        </section>

        <FamilyRollCall copy={home.rollcall} />
        <DayChoreo />
      </main>
    </MotionSurface>
  );
}
