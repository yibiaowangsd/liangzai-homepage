"use client";

import { lazy, Suspense, useEffect, useRef, useState, type MouseEvent } from "react";
import { chapters, chapterFor, type ChapterId } from "./chapters";
import MathNotes from "./MathNotes";
import { ScytaleDesk, VigenereDesk, RotorDesk } from "./ClassicalDesk";
import { CaesarDesk, CurveDesk, SignatureDesk } from "./HandsOn";
import { XorDesk, AesDesk, HashDesk } from "./BlocksDesk";
import { ExchangeDesk, RsaDesk, KemDesk } from "./PublicDesk";

const Guide = lazy(() => import("./Guide"));
const desks = {
  scytale: ScytaleDesk, caesar: CaesarDesk, vigenere: VigenereDesk, rotor: RotorDesk,
  xor: XorDesk, dh: ExchangeDesk, rsa: RsaDesk, curve: CurveDesk,
  aes: AesDesk, hash: HashDesk, signature: SignatureDesk, kem: KemDesk,
};
const address = (id: ChapterId) => "/visual?chapter=" + id;
const number = (n: number) => String(n).padStart(2, "0");

function Chapter({ id, index }: { id: ChapterId; index: number }) {
  const [guide, setGuide] = useState(false);
  const [revision, reset] = useState(0);
  const stage = useRef<HTMLElement>(null);
  const chapter = chapterFor(id);
  const Desk = desks[id];

  function changeMode(showGuide: boolean) {
    setGuide(showGuide);
    if (stage.current && stage.current.getBoundingClientRect().top < 0) {
      stage.current.scrollIntoView({ block: "start" });
    }
  }

  return <>
    <section ref={stage} className="visual-stage" aria-labelledby="scene-title" data-chapter={id}>
      <header>
        <h2 id="scene-title"><span>{number(index + 1)}</span>{chapter.title}<small>{chapter.year}</small></h2>
        <div className="visual-tools">
          <div role="group" aria-label="学习方式">
            <button aria-pressed={!guide} onClick={() => changeMode(false)}>动手试</button>
            <button aria-pressed={guide} onClick={() => changeMode(true)}>分步讲解</button>
          </div>
          {!guide && <button className="visual-reset" onClick={() => reset(n => n + 1)} title="重置当前练习">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 10a8 8 0 1 1 1.5 7M4 4v6h6" />
            </svg>重来
          </button>}
        </div>
        <p>{guide ? chapter.prompt : chapter.task}</p>
      </header>
      <div className="visual-hands" hidden={guide} key={revision}><Desk /></div>
      {guide && <Suspense fallback={<p className="visual-wait">正在打开图解…</p>}>
        <Guide id={id} back={() => changeMode(false)} />
      </Suspense>}
    </section>
    {(id !== "kem" || guide) && <MathNotes id={id} />}
  </>;
}

export default function VisualBook({ initial }: { initial: ChapterId }) {
  const [id, setId] = useState(initial);
  const timeline = useRef<HTMLElement>(null);
  const chapter = chapterFor(id);
  const index = chapters.indexOf(chapter);
  const previous = chapters[index - 1];
  const next = chapters[index + 1];

  function openChapter(target: ChapterId) {
    if (target !== id) window.history.pushState(null, "", address(target));
    setId(target);
    if (timeline.current && timeline.current.getBoundingClientRect().top < 0) {
      timeline.current.scrollIntoView({ block: "start" });
    }
  }

  function follow(event: MouseEvent<HTMLAnchorElement>, target: ChapterId) {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    openChapter(target);
  }

  useEffect(() => {
    const back = () => setId(chapterFor(new URLSearchParams(location.search).get("chapter") ?? undefined).id);
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);

  useEffect(() => {
    const rail = timeline.current;
    const current = rail?.querySelector<HTMLElement>("[aria-current]");
    if (!rail || !current) return;
    const center = () => { rail.scrollLeft = current.offsetLeft + (current.clientWidth - rail.clientWidth) / 2; };
    center();
    window.addEventListener("resize", center);
    return () => window.removeEventListener("resize", center);
  }, [id]);

  return <main id="main-content" className="site-width visual-book" lang="zh-CN">
    <header className="visual-intro">
      <h1>图解密码学</h1>
      <p>从一条纸带到一把共享密钥</p>
      <select aria-label="跳到章节" value={id} onChange={e => openChapter(chapterFor(e.target.value).id)}>
        {chapters.map((item, i) => <option key={item.id} value={item.id}>{number(i + 1)}　{item.name}</option>)}
      </select>
    </header>
    <nav className="visual-timeline" aria-label="密码学时间线" ref={timeline}>
      {chapters.map(item => <a key={item.id} href={address(item.id)} title={item.era + " · " + item.title}
        aria-current={id === item.id ? "step" : undefined} onClick={e => follow(e, item.id)}>
        <span>{item.principle}</span><i />{item.name}
      </a>)}
    </nav>
    <Chapter key={id} id={id} index={index} />
    <div className="visual-end">
      <aside>
        <h3>{chapter.era}</h3>
        <p>{chapter.note}</p>
        <a href={chapter.url} target="_blank" rel="noreferrer">{chapter.source} ↗</a>
      </aside>
      <nav aria-label="相邻章节">
        {next ? <a href={address(next.id)} onClick={e => follow(e, next.id)}>下一章　{next.name} →</a>
          : <a href="/pqc-arsenal?algorithm=ml-kem">查阅 ML-KEM 参数 →</a>}
        {previous && <a href={address(previous.id)} onClick={e => follow(e, previous.id)}>← 上一章　{previous.name}</a>}
      </nav>
    </div>
  </main>;
}
