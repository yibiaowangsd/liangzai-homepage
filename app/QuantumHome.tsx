import Link from "next/link";
import { Suspense } from "react";
import { MotionSurface } from "./experience/Motion";
import HomeDispatch from "./studio/HomeDispatch";
import FamilyRollCall from "./milk/FamilyRollCall";
import NaiwaAsks from "./milk/NaiwaAsks";
import HeadingReveal from "./milk/HeadingReveal";
import { coreCategories } from "./news/news-api";
import { getSiteLanguage } from "./i18n/site-language";
import "./milk/home.css";
import "./milk/home-v3.css";

export default async function QuantumHome() {
  const { messages } = await getSiteLanguage();
  const home = messages.home;
  return (
    <MotionSurface className="mk-film">
      <main id="main-content" className="milk mk-home v3">
        {/* SECTION: hero */}
        <section className="v3-hero" aria-labelledby="home-title">
          <span className="v3-ghost" aria-hidden="true">奶</span>
          <div className="v3-hero-copy">
            <h1 id="home-title" className="milk-display v3-title">
              <span className="v3-line"><span style={{ "--i": 0 } as React.CSSProperties}>今天的奶</span></span>
              <span className="v3-line"><span style={{ "--i": 1 } as React.CSSProperties}>已经温好了</span></span>
            </h1>
            <p className="v3-sub">我是 Yibiao，做抗量子密码。这里每天更新一份前沿简报，常备一间能跑真算法的实验室，还住着两个小家伙。</p>
            <div className="v3-cta">
              <Link className="milk-button" data-tone="butter" href="/news">喝今天这一瓶</Link>
              <Link className="milk-link" href="/about">认识 Yibiao</Link>
            </div>
          </div>
          <div className="v3-naiwa"><NaiwaAsks copy={home.naiwa} /></div>
        </section>

        {/* SECTION: morning */}
        <section className="v3-chapter" id="morning" data-tone="butter" aria-labelledby="morning-title">
          <span className="v3-ghost" aria-hidden="true">早</span>
          <header className="v3-head">
            <h2 id="morning-title" className="milk-display">早上，<br />先看看世界发生了什么</h2>
            <p>每天更新一期：后量子密码、协议迁移、标准、网络安全和 AI。</p>
          </header>
          <nav className="v3-topics" aria-label="新闻栏目">{coreCategories.map(category => <Link key={category} href={`/news?category=${category}`}>{messages.chrome.categories[category]}</Link>)}</nav>
          <Suspense fallback={<div className="mk-dispatch-empty" role="status"><p>{home.morning.loading}</p></div>}><HomeDispatch /></Suspense>
          <p className="v3-more"><Link className="milk-link" href="/news">读完整简报</Link><Link className="milk-link" href="/news/subscribe">订阅日报</Link></p>
        </section>

        {/* SECTION: noon */}
        <section className="v3-chapter" id="noon" data-tone="milk" aria-labelledby="noon-title">
          <span className="v3-ghost" aria-hidden="true">午</span>
          <header className="v3-head">
            <h2 id="noon-title" className="milk-display">中午，<br />在浏览器里<br />验证一次</h2>
            <p>生成 ML-KEM 密钥，完成封装与解封，再比较双方的共享秘密。</p>
          </header>
          <ul className="v3-algos" aria-label="可运行的算法"><li>ML-KEM</li><li>ML-DSA</li><li>SLH-DSA</li><li>SM2</li></ul>
          <div className="v3-cta">
            <a className="milk-button" data-tone="quiet" href="/pqc-practice">进入密码实验室</a>
            <Link className="milk-link" href="/pqc-arsenal">读算法原理</Link>
            <Link className="milk-link" href="/research">深度研究札记</Link>
          </div>
          <img className="v3-cutout" src="/assets/characters-v2/arsenal-liangzai-clean.webp" width="1024" height="1536" alt="蓝白机甲、头顶蓝色天线的量仔" loading="lazy" decoding="async" />
        </section>

        {/* SECTION: family */}
        <section className="v3-chapter" id="family" data-tone="cobalt" aria-labelledby="family-title">
          <span className="v3-ghost" aria-hidden="true">家</span>
          <header className="v3-head">
            <h2 id="family-title" className="milk-display">傍晚，<br />家里人到齐</h2>
            <p>一个负责量，一个负责守。</p>
          </header>
          <ul className="v3-pair">
            <li data-member="liangzai"><Link href="/archive#liangzai">
              <span className="v3-pair-verb milk-display" aria-hidden="true">量</span>
              <img src="/assets/characters-v2/arsenal-liangzai-clean.webp" width="1024" height="1536" alt={home.family.liangzai.alt} loading="lazy" decoding="async" />
              <span className="v3-pair-name milk-display">量仔<small>什么都要量一量才放心。新闻来源、握手耗时、每一个测试向量，都归他管。</small><em>读量仔小传</em></span>
            </Link></li>
            <li data-member="naiwa"><Link href="/archive#naiwa">
              <span className="v3-pair-verb milk-display" aria-hidden="true">守</span>
              <img src="/assets/naiwa/stand.webp" width="760" height="1140" alt={home.family.naiwa.alt} loading="lazy" decoding="async" />
              <span className="v3-pair-name milk-display">奶蛙<small>话不多，却一步不退。答案出现以前，他抱着奶瓶替大家多撑一会儿。</small><em>看奶蛙的档案</em></span>
            </Link></li>
          </ul>
          <p className="v3-more"><Link className="milk-link" href="/models">旋转查看角色模型</Link></p>
        </section>

        {/* SECTION: night */}
        <section className="v3-chapter" id="night" data-tone="night" aria-labelledby="night-title">
          <span className="v3-ghost" aria-hidden="true">夜</span>
          <header className="v3-head">
            <h2 id="night-title" className="milk-display">夜里，<br />听一个睡前故事</h2>
            <p>《星际漫游》：量仔与奶蛙并肩迎战 Shor 大魔王，十一页插画，逐页旁白。</p>
          </header>
          <div className="v3-cta"><Link className="milk-button" data-tone="butter" href="/storybook">翻开星际漫游</Link></div>
          <figure className="v3-book">
            <img className="v3-cover" src="/assets/book-v2/00-cover.webp" width="1600" height="900" alt={home.night.coverAlt} loading="lazy" decoding="async" />
            <img className="v3-listener" src="/assets/naiwa/book.webp" width="760" height="1140" alt={home.night.listenerAlt} loading="lazy" decoding="async" />
          </figure>
        </section>
        <FamilyRollCall copy={home.rollcall} />
        <HeadingReveal />
      </main>
    </MotionSurface>
  );
}
