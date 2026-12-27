"use client";

import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { chapters, chapterFor, type ChapterId } from "./chapters";
import MathNotes from "./MathNotes";
import { Scytale, Vigenere, Rotor } from "./Classical";
import { Caesar, Curve, Signature } from "./Foundations";
import { Xor, Aes, Hash } from "./Blocks";
import { Exchange, Rsa, Kem } from "./PublicKey";

const scenes = {
  scytale: Scytale, caesar: Caesar, vigenere: Vigenere, rotor: Rotor,
  xor: Xor, dh: Exchange, rsa: Rsa, curve: Curve,
  aes: Aes, hash: Hash, signature: Signature, kem: Kem,
};
const address = (id: ChapterId) => "/visual?chapter=" + id;
const number = (n: number) => String(n).padStart(2, "0");

export default function VisualBook({ initial }: { initial: ChapterId }) {
  const [id, setId] = useState(initial);
  const [step, setStep] = useState(0);
  const [playing, play] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [continuous, setContinuous] = useState(false);
  const timeline = useRef<HTMLElement>(null);
  const chapter = chapterFor(id);
  const index = chapters.indexOf(chapter);
  const previous = chapters[index - 1];
  const next = chapters[index + 1];
  const last = chapter.steps.length - 1;
  const Scene = scenes[id];

  const stage = useRef<HTMLElement>(null);
  const reveal = useCallback(() => {
    const rect = stage.current?.getBoundingClientRect();
    if (rect && rect.top > 8 && rect.bottom > window.innerHeight) {
      window.scrollBy({ top: Math.min(rect.top - 8, rect.bottom - window.innerHeight + 8),
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    }
  }, []);

  const openChapter = useCallback((target: ChapterId, auto = false) => {
    if (target !== id) {
      if (auto) window.history.replaceState(null, "", address(target));
      else window.history.pushState(null, "", address(target));
    }
    play(auto);
    setStep(0);
    setId(target);
    if (auto) stage.current?.scrollIntoView({ block: "start" });
    else if (timeline.current && timeline.current.getBoundingClientRect().top < 0) {
      timeline.current.scrollIntoView({ block: "start" });
    }
  }, [id]);

  function follow(event: MouseEvent<HTMLAnchorElement>, target: ChapterId) {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    openChapter(target);
  }

  const seek = useCallback((target: number) => {
    play(false);
    setStep(Math.max(0, Math.min(last, target)));
  }, [last]);

  const toggle = useCallback(() => {
    if (!playing) {
      reveal();
      if (step === last) setStep(0);
    }
    play(!playing);
  }, [last, playing, reveal, step]);

  useEffect(() => {
    const back = () => {
      setId(chapterFor(new URLSearchParams(location.search).get("chapter") ?? undefined).id);
      setStep(0);
      play(false);
    };
    const pause = () => { if (document.hidden) play(false); };
    window.addEventListener("popstate", back);
    document.addEventListener("visibilitychange", pause);
    return () => {
      window.removeEventListener("popstate", back);
      document.removeEventListener("visibilitychange", pause);
    };
  }, []);

  useEffect(() => {
    const rail = timeline.current;
    const current = rail?.querySelector<HTMLElement>("[aria-current]");
    if (rail && current) rail.scrollLeft = current.offsetLeft + (current.clientWidth - rail.clientWidth) / 2;
  }, [id]);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      if (step < last) setStep(step + 1);
      else if (continuous && next) openChapter(next.id, true);
      else play(false);
    }, 4200 / speed);
    return () => window.clearTimeout(timer);
  }, [playing, step, last, speed, continuous, next, openChapter]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey ||
        (e.target instanceof Element && e.target.closest("button,a,input,textarea,select,dialog,[contenteditable]"))) return;
      if (e.key === " ") toggle();
      else if (e.key === "ArrowLeft") seek(step - 1);
      else if (e.key === "ArrowRight") seek(step + 1);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [step, seek, toggle]);

  return <main id="main-content" className="site-width visual-book" lang="zh-CN">
    <header className="visual-intro">
      <h1>图解密码学</h1>
      <p>从一条纸带到一把共享密钥</p>
      <select aria-label="跳到章节" value={id} onChange={e => openChapter(chapterFor(e.target.value).id)}>
        {chapters.map((item, i) => <option key={item.id} value={item.id}>{number(i + 1)}　{item.name}</option>)}
      </select>
    </header>
    <nav className="visual-timeline" aria-label="密码学时间线" ref={timeline}>
      {chapters.map(item => <a key={item.id} href={address(item.id)}
        aria-current={id === item.id ? "step" : undefined} onClick={e => follow(e, item.id)}>
        <span>{item.year}</span><i />{item.name}
      </a>)}
    </nav>
    <section ref={stage} className="visual-stage" aria-labelledby="scene-title" data-chapter={id} data-step={step}>
      <header>
        <h2 id="scene-title"><span>{number(index + 1)}</span>{chapter.title}</h2>
        <p>{chapter.prompt}</p>
      </header>
      <div className="visual-drawing" key={id} onClickCapture={() => play(false)} onChangeCapture={() => play(false)}>
        <Scene step={step} />
      </div>
      <div className="visual-playback" role="group" aria-label="动画控制">
        <div className="visual-transport">
          <button onClick={() => { seek(step - 1); reveal(); }} disabled={step === 0} aria-label="上一步" title="上一步">
            <svg viewBox="0 0 24 24"><path d="M6 5h2v14H6zM18 5 8 12l10 7z" /></svg>
          </button>
          <button className="visual-play" onClick={toggle}>
            <svg viewBox="0 0 24 24"><path d={playing ? "M6 5h4v14H6zM14 5h4v14h-4z" : "M6 4v16l14-8z"} /></svg>
            {playing ? "暂停" : step === last ? "重播" : "播放"}
          </button>
          <button onClick={() => { seek(step + 1); reveal(); }} disabled={step === last} aria-label="下一步" title="下一步">
            <svg viewBox="0 0 24 24"><path d="M16 5h2v14h-2zM6 5l10 7-10 7z" /></svg>
          </button>
        </div>
        <div className="visual-step" aria-live="polite" aria-atomic="true">
          <span>{step + 1} / {last + 1}</span>{chapter.steps[step]}
        </div>
        <input className="visual-seek" aria-label="动画进度" aria-valuetext={chapter.steps[step]}
          type="range" value={step} min={0} max={last} onChange={e => seek(Number(e.target.value))} />
        <div className="visual-options">
          <select aria-label="播放速度" value={speed} onChange={e => setSpeed(Number(e.target.value))}>
            {[0.5, 1, 1.5, 2].map(value => <option key={value} value={value}>{value}×</option>)}
          </select>
          <label><input type="checkbox" checked={continuous} onChange={e => setContinuous(e.target.checked)} />连播</label>
        </div>
      </div>
    </section>
    <MathNotes key={id} id={id} onOpen={() => play(false)} />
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
