"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { readBookmark, saveBookmark, subscribeBookmark } from "./reading";
import Link from "next/link";
import { pages, narrationTracks } from "./storyData";
import { gsap, useGSAP, useExperience } from "../experience/Motion";
import "./cinema-reader.css";
import "./milk-reader.css";

export default function StoryBook({ initial }: { initial: number }) {
  const bookmark = useSyncExternalStore(subscribeBookmark, readBookmark, () => 0);
  const [current, setCurrent] = useState(initial),
    [continuous, setContinuous] = useState(true),
    [started, setStarted] = useState(false),
    [playing, setPlaying] = useState(false),
    [error, setError] = useState(false),
    [contents, setContents] = useState(false);
  const root = useRef<HTMLElement>(null),
    audio = useRef<HTMLAudioElement>(null),
    direction = useRef(1),
    stage = useRef<HTMLElement>(null),
    timeline = useRef<HTMLElement>(null),
    illustration = useRef<HTMLDialogElement>(null),
    touch = useRef<{ x: number; y: number } | null>(null),
    resume = useRef(false),
    tocButton = useRef<HTMLButtonElement>(null);
  const { enabled } = useExperience();
  const page = pages[current];
  const turn = useCallback(
    (next: number, keepPlaying = false) => {
      if (next < 0 || next >= pages.length || next === current) return;
      direction.current = next > current ? 1 : -1;
      resume.current = keepPlaying;
      audio.current?.pause();
      setStarted(false);
      setPlaying(false);
      setError(false);
      setCurrent(next);
      const url = new URL(location.href);
      if (next === 0) url.searchParams.delete("page");
      else url.searchParams.set("page", String(next + 1));
      history.replaceState(history.state, "", url);
      saveBookmark(next);
      // A turn made below the picture should reveal the new illustration.
      if (!illustration.current?.open && stage.current && stage.current.getBoundingClientRect().top < 0) {
        stage.current.scrollIntoView({ block: "start", behavior: "instant" });
      }
    },
    [current],
  );
  useEffect(() => {
    if (initial) saveBookmark(initial);
  }, [initial]);
  useEffect(() => {
    const strip = timeline.current;
    const active = strip?.querySelector("button[aria-current]");
    if (!strip || !active || strip.scrollWidth <= strip.clientWidth) return;
    const item = active.getBoundingClientRect();
    const area = strip.getBoundingClientRect();
    strip.scrollLeft += item.left - area.left + (item.width - area.width) / 2;
  }, [current]);
  useGSAP(
    () => {
      if (!enabled) return;
      gsap
        .timeline({ defaults: { ease: "power3.out" } })
        .from(".reader-image", { scale: 1.06, autoAlpha: 0, duration: 1.1 }, 0)
        .from(
          ".reader-copy > *",
          {
            y: direction.current * 22,
            autoAlpha: 0,
            stagger: 0.07,
            duration: 0.7,
          },
          0.12,
        );
    },
    { scope: root, dependencies: [current, enabled], revertOnUpdate: true },
  );
  useEffect(() => {
    const a = audio.current;
    if (!a) return;
    if (resume.current) {
      resume.current = false;
      void a.play().catch((failure) => {
        if (failure.name !== "AbortError" && a.getAttribute("src") === narrationTracks[current]) setError(true);
      });
    }
    return () => a.pause();
  }, [current]);
  useEffect(() => {
    const pause = () => {
      if (document.hidden) audio.current?.pause();
    };
    document.addEventListener("visibilitychange", pause);
    return () => {
      document.removeEventListener("visibilitychange", pause);
    };
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target;
      if (e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey || !(el instanceof HTMLElement)) return;
      if (contents) {
        if (e.key === "Escape" && root.current?.contains(el)) {
          setContents(false);
          tocButton.current?.focus();
        }
        return;
      }
      if (el !== document.body && !root.current?.contains(el)) return;
      if (el.isContentEditable || el.closest("input,textarea,select,video,audio")) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        turn(current + 1);
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        turn(current - 1);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [contents, current, turn]);
  const toggleAudio = () => {
    const track = audio.current;
    if (!track) return;
    if (!track.paused) track.pause();
    else {
      if (track.error) track.load();
      void track.play().catch((failure) => {
        if (failure.name !== "AbortError" && track.getAttribute("src") === narrationTracks[current]) setError(true);
      });
    }
  };
  return (
    <main
      ref={root}
      id="main-content"
      className="cinema-reader"
      data-tone={page.tone}
    >
      <audio
        ref={audio}
        src={narrationTracks[current]}
        preload="none"
        onPlay={() => {
          setPlaying(true);
          setStarted(true);
          setError(false);
        }}
        onPause={() => setPlaying(false)}
        onError={() => {
          setPlaying(false);
          setError(true);
        }}
        onEnded={() => {
          setPlaying(false);
          setStarted(false);
          if (continuous && current < pages.length - 1 && !document.hidden) turn(current + 1, true);
        }}
      />
      <div className="reader-bar">
        <Link href="/" className="reader-back" aria-label="星际漫游，返回首页">
          星际漫游
        </Link>
        <span>A bedtime story · 约 5 分钟</span>
        <button
          ref={tocButton}
          aria-expanded={contents}
          aria-controls="story-contents"
          onClick={() => setContents(!contents)}
        >
          {contents ? "收起章节" : "章节目录"}
          <i aria-hidden="true">{contents ? "－" : "＋"}</i>
        </button>
      </div>
      {contents && (
        <nav
          id="story-contents"
          className="story-contents"
          aria-label="故事章节"
        >
          {pages.map((p, i) => (
            <button
              key={p.title}
              aria-current={current === i ? "step" : undefined}
              aria-label={`跳到第 ${i + 1} 页：${p.title}`}
              onClick={() => {
                turn(i);
                setContents(false);
                tocButton.current?.focus();
              }}
            >
              <span>{String(i + 1).padStart(2, "0")}</span>
              {p.title}
            </button>
          ))}
        </nav>
      )}
      <section
        ref={stage}
        className="reader-stage"
        aria-label="量子星守护者动画书"
        onPointerDown={(e) => {
          touch.current = e.isPrimary && e.pointerType !== "mouse" && !(e.target as HTMLElement).closest("button,a")
            ? { x: e.clientX, y: e.clientY } : null;
        }}
        onPointerUp={(e) => {
          if (touch.current !== null) {
            const dx = e.clientX - touch.current.x;
            const dy = e.clientY - touch.current.y;
            touch.current = null;
            if (Math.abs(dx) > Math.max(55, Math.abs(dy) * 1.25)) turn(current + (dx < 0 ? 1 : -1));
          }
        }}
        onPointerCancel={() => {
          touch.current = null;
        }}
      >
        <div className="reader-art">
          <img
            className="reader-image"
            key={page.image}
            src={page.image}
            alt={page.alt}
            fetchPriority="high"
          />
          <div className="reader-art-shade" />
          <span className="reader-caption">{page.caption}</span>
          <button type="button" className="reader-enlarge" aria-haspopup="dialog"
            onClick={() => illustration.current?.showModal()}>查看原图</button>
        </div>
        <div className="reader-copy" aria-live="polite" aria-atomic="true">
          <p className="eyebrow">{page.chapter}</p>
          <h1>{page.title}</h1>
          <p className="reader-body">{page.body}</p>
          <blockquote>{page.quote}</blockquote>
          {current === 0 && (
            <div className="reader-actions">
              <button className="silver-button" onClick={() => turn(1)}>翻开故事</button>
              {bookmark > 0 && <button className="reader-resume" onClick={() => turn(bookmark)}>接着读第 {bookmark + 1} 页</button>}
            </div>
          )}
          {current === pages.length - 1 && (
            <div className="reader-actions">
              <Link className="silver-button" href="/pqc-arsenal">探索密码图鉴</Link>
              <button className="reader-resume" onClick={() => turn(0)}>回到封面</button>
            </div>
          )}
        </div>
      </section>
      <div className="reader-controls">
        <div className="reader-audio">
          <button
            onClick={toggleAudio}
            title="收听或继续旁白"
            aria-pressed={playing}
          >
            <span className="audio-icon" aria-hidden="true">
              {playing ? "Ⅱ" : "▷"}
            </span>
            {playing ? "暂停旁白" : started ? "继续旁白" : "播放旁白"}
          </button>
          <label className="reader-continuous">
            <input type="checkbox" checked={continuous} onChange={e => setContinuous(e.target.checked)} />
            自动连播
          </label>
          {error && <span role="alert">旁白未能播放，请点击重试</span>}
        </div>
        <div className="reader-listener" data-asleep={current >= 8}>
          <img key={current >= 8 ? "sleep" : "book"} src={current >= 8 ? "/assets/naiwa/sleep.webp" : "/assets/naiwa/book.webp"} width={current >= 8 ? 1140 : 760} height={current >= 8 ? 760 : 1140} alt="" />
          <span><b>{current >= 8 ? "奶蛙睡着了" : "奶蛙在听"}</b>{current >= 8 ? "后面的，替他小声读完" : "故事里，大家叫他奶龙"}</span>
        </div>
        <div className="reader-pagination">
          <button
            onClick={() => turn(current - 1)}
            disabled={current === 0}
            aria-label="上一页"
          >
            上一页
          </button>
          <span>
            <b>{String(current + 1).padStart(2, "0")}</b> / {pages.length}
          </span>
          <button
            onClick={() => turn(current + 1)}
            disabled={current === pages.length - 1}
            aria-label="下一页"
          >
            下一页
          </button>
        </div>
      </div>
      <nav ref={timeline} className="reader-timeline" aria-label="全部故事页面">
        {pages.map((p, i) => (
          <button
            key={p.title}
            aria-label={`跳到第 ${i + 1} 页：${p.title}`}
            aria-current={current === i ? "step" : undefined}
            onClick={() => turn(i)}
          >
            <span style={{ backgroundImage: `url(${p.image})` }} />
            <small>{String(i + 1).padStart(2, "0")}</small>
            <strong>{p.title}</strong>
          </button>
        ))}
      </nav>
      <div className="reader-note">
        <span>共 11 页 · 支持左右方向键与触屏滑动</span>
        <nav aria-label="走出绘本">
          <Link href="/archive#legend">读奶量同盟小传</Link>
          <Link href="/models">看双人模型</Link>
          <Link href="/pqc-arsenal">探索密码图鉴</Link>
        </nav>
      </div>
      <dialog className="reader-lightbox" ref={illustration} aria-label="绘本原图">
        <img src={page.image} alt={page.alt} />
        <div>
          <button disabled={current === 0} onClick={() => turn(current - 1)}>上一幅</button>
          <span aria-live="polite">{current + 1} / {pages.length}　{page.title}</span>
          <button disabled={current === pages.length - 1} onClick={() => turn(current + 1)}>下一幅</button>
          <button onClick={() => illustration.current?.close()}>关闭</button>
        </div>
      </dialog>
    </main>
  );
}
