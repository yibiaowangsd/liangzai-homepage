import Link from "next/link";
import { Suspense } from "react";
import { MotionSurface } from "./experience/Motion";
import HomeDispatch from "./studio/HomeDispatch";
import FamilyVisitors from "./milk/FamilyVisitors";
import FamilyRollCall from "./milk/FamilyRollCall";
import NaiwaAsks from "./milk/NaiwaAsks";
import DayChoreo from "./milk/DayChoreo";
import { familyMembers } from "./milk/family-members";
import { getSiteLanguage } from "./i18n/site-language";
import { coreCategories } from "./news/news-api";
import ProjectIndex from "./milk/ProjectIndex";
import "./milk/home.css";
import "./milk/home-v4.css";
import "./milk/home-visitors.css";
import "./milk/home-pixel.css";
import "./milk/dusk.css";

const dayTimes = { morning: "08:10", noon: "12:30", family: "18:00", night: "21:30" } as const;
const dayStops = ["morning", "noon", "family", "night"] as const;

export default async function QuantumHome() {
  const { messages } = await getSiteLanguage();
  const home = messages.home;
  const { opening } = home;
  const [beforeTime, afterTime] = opening.schedule.split("{time}");
  const { directory } = messages.chrome;
  return (
    <MotionSurface className="mk-film">
      <main id="main-content" className="milk mk-home v4" data-active-world="original">
        {/* SECTION: hero */}
        <section className="v4-hero" aria-labelledby="home-title" data-hero>
          <div className="v4-sky" aria-hidden="true" />
          <div className="v4-hero-copy">
            <h1 id="home-title" className="milk-display v4-title">
              <span className="v4-line">{opening.headline}</span>
              <span className="v4-line">{beforeTime}<time dateTime="08:10">8:10</time>{afterTime}</span>
            </h1>
            <p className="v4-sub">{opening.intro}</p>
            <div className="v4-cta">
              <Link className="milk-button" data-tone="butter" data-magnetic href="/news">{opening.news}</Link>
              <Link className="milk-link v4-certificate-link" href="/naiwa-certificate">{messages.chrome.destinations["/naiwa-certificate"].name}</Link>
              <a className="milk-link v4-day-link" href="#day-plan">{home.day.label}</a>
            </div>
          </div>
          <div className="v4-hero-naiwa" data-hero-naiwa><NaiwaAsks copy={home.naiwa} /></div>
          <FamilyVisitors />
          <a className="v4-cue" href="#projects"><span>{directory.title}</span><i aria-hidden="true" /></a>
        </section>

        <ProjectIndex chrome={messages.chrome} />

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
                  <p className="v4-scene-tag">08:10 · {home.morning.time}</p>
                  <h2 className="milk-display v4-scene-title">{home.morning.title}</h2>
                </div>
                <div className="v4-abstract">
                  <p className="v4-motto">{home.hero.title}</p>
                  <p className="v4-scene-lead">{home.morning.description}</p>
                </div>
              </header>
              <ul className="v4-topics" aria-label={home.morning.categories}>
                {coreCategories.map(key => <li key={key}><Link prefetch={false} href={`/news?category=${key}`}>{messages.chrome.categories[key]}</Link></li>)}
              </ul>
              <div className="v4-edition">
                <Suspense fallback={<div className="mk-dispatch-empty" role="status"><p>{home.morning.loading}</p></div>}><HomeDispatch /></Suspense>
              </div>
              <div className="v4-scene-footer">
                <p className="v4-more"><Link className="milk-link" href="/news">{home.morning.briefing}</Link><Link className="milk-link" href="/news/subscribe">{home.morning.subscribeLink}</Link></p>
                <Link prefetch={false} className="v4-next" href="#noon">12:30 · {home.day.noon[1]}</Link>
              </div>
            </div></article>
            <article className="v4-scene" id="noon" data-scene="1" data-time={dayTimes.noon}><div className="v4-scene-body">
              <div className="v4-spread">
                <header className="v4-intro">
                  <p className="v4-scene-tag">12:30 · {home.noon.time}</p>
                  <h2 className="milk-display v4-scene-title v4-pre">{home.noon.labTitle}</h2>
                  <p className="v4-scene-lead">{home.noon.labDescription}</p>
                </header>
                <div className="v4-data">
                  <table className="v4-sizes">
                    <caption>{opening.tryIt}</caption>
                    <thead><tr><th scope="col">{opening.algorithm}</th><th scope="col">{opening.publicKey}</th><th scope="col">{opening.output}</th></tr></thead>
                    <tbody>
                      <tr><th scope="row"><a href="/pqc-practice/index.html?algorithm=ml-kem&variant=768">ML-KEM-768</a></th><td>1,184 B</td><td>1,088 B</td></tr>
                      <tr><th scope="row"><a href="/pqc-practice/index.html?algorithm=ml-dsa&variant=65">ML-DSA-65</a></th><td>1,952 B</td><td>3,309 B</td></tr>
                      <tr><th scope="row"><a href="/pqc-practice/index.html?algorithm=slh-dsa&variant=128s&hash=sha2">SLH-DSA-SHA2-128s</a></th><td>32 B</td><td>7,856 B</td></tr>
                    </tbody>
                  </table>
                  <p className="v4-scene-lead">{opening.experiment}</p>
                </div>
                <div className="v4-cta">
                  <a className="milk-button" data-tone="milk" data-magnetic href="/pqc-practice">{home.noon.lab}</a>
                  <Link className="milk-link" href="/pqc-arsenal">{home.noon.algorithms}</Link>
                  <Link className="milk-link" href="/research">{home.noon.research}</Link>
                </div>
              </div>
              <Link prefetch={false} className="v4-next" href="#family">18:00 · {home.rollcall.title}</Link>
            </div></article>
            <article className="v4-scene" id="family" data-scene="2" data-time={dayTimes.family}><div className="v4-scene-body">
              <header className="v4-masthead">
                <div className="v4-intro">
                  <p className="v4-scene-tag">18:00 · {home.family.time}</p>
                  <h2 className="milk-display v4-scene-title">{home.family.title}</h2>
                </div>
                <div className="v4-abstract">
                  <p className="v4-scene-lead">{home.family.description}</p>
                </div>
              </header>
              <ul className="v4-pair">
                <li data-member="liangzai"><Link href="/archive#liangzai">
                  <img src="/assets/characters-v2/arsenal-liangzai-clean.webp" width="1024" height="1536" alt={home.family.liangzai.alt} loading="lazy" decoding="async" />
                  <span className="v4-pair-name milk-display">{home.family.liangzai.name}<small>{home.family.liangzai.description}</small><em>{home.family.liangzai.action}</em></span>
                </Link></li>
                <li data-member="naiwa"><Link href="/archive#naiwa">
                  <img src="/assets/naiwa/stand.webp" width="760" height="1140" alt={home.family.naiwa.alt} loading="lazy" decoding="async" />
                  <span className="v4-pair-name milk-display">{home.family.naiwa.name}<small>{home.family.naiwa.description}</small><em>{home.family.naiwa.action}</em></span>
                </Link></li>
              </ul>
              <div className="v4-family-links">
                <Link className="v4-certificate-ticket" href="/naiwa-certificate">
                  <span className="v4-ticket-stamp" aria-hidden="true"><img src="/assets/naiwa/mail.webp" width="760" height="1140" alt="" loading="lazy" /></span>
                  <span><strong>{messages.chrome.destinations["/naiwa-certificate"].name}</strong><small>{messages.chrome.destinations["/naiwa-certificate"].description}</small></span>
                </Link>
                <p className="v4-more"><Link className="milk-link" href="/models">{home.family.models}</Link></p>
              </div>
              <Link prefetch={false} className="v4-next" href="#night">21:30 · {home.day.night[1]}</Link>
            </div></article>
            <article className="v4-scene" id="night" data-scene="3" data-time={dayTimes.night}><div className="v4-scene-body">
              <div className="v4-spread">
                <header className="v4-intro">
                  <p className="v4-scene-tag">21:30 · {home.night.time}</p>
                  <h2 className="milk-display v4-scene-title">{home.night.title}</h2>
                  <p className="v4-scene-lead">{home.night.description}</p>
                </header>
                <figure className="v4-book">
                  <img className="v4-cover" src="/assets/book-v2/00-cover.webp" width="1600" height="900" alt={home.night.coverAlt} loading="lazy" decoding="async" />
                  <img className="v4-listener" src="/assets/naiwa/book.webp" width="760" height="1140" alt={home.night.listenerAlt} loading="lazy" decoding="async" />
                </figure>
                <div className="v4-cta">
                  <Link className="milk-button" data-tone="butter" data-magnetic href="/storybook">{home.night.story}</Link>
                  <Link prefetch={false} className="milk-link" href="#milk-family">{home.rollcall.title} · {familyMembers.length}</Link>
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
