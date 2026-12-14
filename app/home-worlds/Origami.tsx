"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import "./Origami.css";

/* Papercraft plan: four familiar time stops printed on 220 gsm warm-ivory stock.
   Moss, terracotta, Prussian blue and mauve ink; left-front key at 45°, amber
   contact shadows; book shot at reading angle (not a navigable 3D scene).
   A crease is the axis: rotate terrain and figures up in 560 ms, 65 ms apart.
   No sound or idle animation. Portrait keeps all text outside the fold. */
const chapters = [
  { id: "dawn", time: "08:10", name: "晨报", title: "晨光里，拆一封世界来信", copy: "奶蛙把前沿简报塞进晨光。展开这页，去看看抗量子密码、网络安全和 AI 今天有什么新动静。", href: "/news", action: "打开今日简报" },
  { id: "lab", time: "12:30", name: "工坊", title: "纸桌上，搭一间密码实验室", copy: "量仔摆好两台工作台。把公钥递过去，把密文送回来，亲手看看双方如何得到同一把共享密钥。", href: "/pqc-practice", action: "走进密码实验室" },
  { id: "ca", time: "18:00", name: "证书", title: "掀开封蜡，看看谁签了名", copy: "奶 CA 的柜台上有两叠证书：传统与抗量子。从 CSR 申请开始，沿折痕认出每个字段和签章。", href: "/naiwa-certificate", action: "去奶 CA 领证" },
  { id: "night", time: "21:30", name: "星夜", title: "灯熄了，纸月亮升起来", copy: "量仔和奶蛙把量子星系折进绘本。挑一页翻开，也可以听原有的逐页旁白。", href: "/storybook", action: "翻开星际漫游" },
] as const;

type Scene = (typeof chapters)[number]["id"];

function PaperScene({ scene }: { scene: Scene }) {
  return (
    <div className="ori-diorama" aria-hidden="true">
      <div className="ori-floor"><i /><i /><i /><i /><b /></div>
      <div className="ori-fold ori-fold-back">
        <svg viewBox="0 0 470 280" role="presentation">
          {scene === "dawn" && <>
            <path className="ori-rim" fill="#e5ad59" d="M160 133a75 75 0 0 1 150 0z"/><path stroke="#b57738" strokeWidth="3" fill="none" d="M177 87l10-16m24-15 19-6m24 1 17 7m16 14 11 14"/>
            <path className="ori-rim" fill="#9cad77" d="M12 222Q88 110 167 148q41-26 86 38 67-82 166-38l42 74z"/>
            <path className="ori-rim" fill="#6d8b69" d="M20 222q77-69 153-46 73-69 154-17l133 63z"/>
          </>}
          {scene === "lab" && <>
            <path className="ori-rim" fill="#83adb3" d="m79 223 3-95 36-22 33 22 1 94Z M318 223l2-99 36-23 36 23v99Z"/><path fill="#a8c3ba" stroke="#42656a" strokeWidth="4" d="M116 99V68h90v25m62 0V68h90v32"/>
            <path className="ori-rim" fill="#547d89" d="M158 223V96l76-43 78 43v127z"/><path className="ori-rim" fill="#e5e5bc" d="M190 206v-88l45-28 45 28v88z"/>
            <path fill="none" stroke="#508388" strokeWidth="6" strokeLinecap="round" d="m219 147-12 14 12 12m31-26 12 14-12 12m-10-30-9 35"/>
          </>}
          {scene === "ca" && <>
            <path className="ori-rim" fill="#b87865" d="M27 222V131h36v-25h35v27h35v89zm304 0v-87h40v-28h36v22h28v93z"/>
            <path className="ori-rim" fill="#a96658" d="M125 223V121l110-75 110 75v102z"/><path className="ori-rim" fill="#e8bc84" d="M155 222v-80l80-56 80 56v80z"/>
            <path fill="none" stroke="#9b574a" strokeWidth="4" d="M165 147l70-47 70 47m-140 15 70-46 70 46"/>
          </>}
          {scene === "night" && <>
            <path className="ori-rim" fill="#ecd174" d="M282 46a53 53 0 1 0 66 66 52 52 0 0 1-66-66z"/>
            <path fill="#e4b96e" stroke="#80645c" strokeWidth="2" d="m114 61 5 13 13 4-13 5-5 13-5-13-13-5 13-4zm91 19 4 11 11 4-11 4-4 11-4-11-11-4 11-4zm190-8 4 11 11 4-11 4-4 11-4-11-11-4 11-4z"/>
            <path className="ori-rim" fill="#8584a5" d="M12 224 95 139l65 36 72-53 78 65 64-43 85 80z"/><path className="ori-rim" fill="#5b6e8d" d="M12 225q86-62 151-41 52-62 127 2 61-43 168 39z"/>
          </>}
        </svg>
      </div>
      <div className="ori-fold ori-fold-prop">
        <svg viewBox="0 0 470 280" role="presentation">
          {scene === "dawn" && <>
            <path className="ori-rim" fill="#c87d57" d="m63 224 48-47 230 1 64 46z"/>
            <path className="ori-rim" fill="#f3dfad" d="m102 153 79-22 64 21 62-24 62 19v67l-59-14-64 22-67-21-77 18z"/>
            <path className="ori-rim" fill="#f8eac4" d="m102 153 78-22 65 21v68l-66-21-77 20z"/>
            <path stroke="#987352" strokeWidth="3" fill="none" d="m118 166 60-17 52 16m-112 8 60-15 51 15m-111 8 34-9m113-7 43-16 46 12m-89 13 43-16 46 12m-90 13 24-8"/>
          </>}
          {scene === "lab" && <>
            <path className="ori-rim" fill="#4e7b82" d="M62 221v-47l39-20h268l39 20v47z"/>
            <path className="ori-rim" fill="#9dc0b2" d="m62 174 39-20h268l39 20v17H62z"/><path fill="#416c75" stroke="#31595e" strokeWidth="3" d="M94 204h157v16H94zm185 0h99v16h-99z"/>
            <path className="ori-rim" fill="#efc96e" d="m256 176 60-29 57 13-59 28Z"/><path fill="none" stroke="#9d7550" strokeWidth="3" d="m262 174 51 0 9-22"/>
            <path className="ori-rim" fill="#e2ddad" d="M118 179v-45h75v45z"/><path fill="#769d90" stroke="#365e5b" strokeWidth="3" d="M127 142h57v28h-57z"/><path d="m137 157 12-8 8 13 13-13" fill="none" stroke="#e8ecc3" strokeWidth="3"/>
          </>}
          {scene === "ca" && <>
            <path className="ori-rim" fill="#b97c61" d="m69 225 26-48h281l23 48z"/>
            <path className="ori-rim" fill="#eab989" d="m96 177 51-17h170l59 17v14H96z"/><path fill="#9e624d" stroke="#793e36" strokeWidth="3" d="M121 197h229v24H121z"/>
            <path className="ori-rim" fill="#eee0bc" d="M171 186v-76h111l19 17v59Z"/><path fill="#c2987e" d="M282 110v19h19z"/><path fill="none" stroke="#947263" strokeWidth="3" d="M182 131h83m-83 12h79m-79 11h42"/>
            <circle className="ori-rim" cx="272" cy="160" r="17" fill="#a94846"/><path fill="#e1a56f" d="m272 148 4 9 10 3-10 3-4 9-3-9-10-3 10-3z"/>
          </>}
          {scene === "night" && <>
            <path className="ori-rim" fill="#a092ac" d="M65 223q71-56 164-27 77-27 181 27z"/>
            <path className="ori-rim" fill="#d9bdd0" d="m97 184 71-39 67 18 67-18 72 39v23l-72-34-67 19-67-19-71 34z"/><path className="ori-rim" fill="#f0dec9" d="m97 184 71-39 67 18v27l-67-17-71 34z"/>
            <path fill="#987c9c" d="m146 178 15-7 16 1-15 7zm18 5 15-7 16 1-15 7z"/><path className="ori-rim" fill="#e1b768" d="m305 159 12 20 24 4-17 16 3 23-22-11-21 11 4-23-17-16 23-4z"/>
          </>}
        </svg>
      </div>
      <div className="ori-fold ori-fold-mascot">
        <svg viewBox="0 0 118 135" role="presentation">
          <path className="ori-rim" fill="#d5a448" d="M13 114c-8-27-6-58 14-73 2-19 13-34 31-34 20 0 29 17 31 35 24 17 25 46 15 73l-21 9H32z"/>
          <path className="ori-rim" fill="#e6bd60" d="M18 110c-7-24-2-51 14-62 3-18 10-34 26-34 14 0 22 15 25 34 18 13 24 35 17 62l-15 9H34z"/>
          <path className="ori-rim" fill="#eed798" d="M34 107c1-23 8-42 25-42s24 19 25 42l-12 12H45z"/>
          <path className="ori-rim" fill="#bd843a" d="m14 105 17 1 9 11-15 11H10zm88 0-17 1-9 11 15 11h15z"/>
          <ellipse cx="39" cy="47" rx="9" ry="13" fill="#788452" stroke="#72573c" strokeWidth="2"/><ellipse cx="77" cy="47" rx="9" ry="13" fill="#788452" stroke="#72573c" strokeWidth="2"/><ellipse cx="40" cy="49" rx="4" ry="7" fill="#3d4232"/><ellipse cx="76" cy="49" rx="4" ry="7" fill="#3d4232"/><path d="M51 61q7 6 14 0" fill="none" stroke="#84583e" strokeWidth="2.5" strokeLinecap="round"/>
          <path className="ori-rim" fill="#b27c47" d="m42 93 17-4 18 5-6 18-24-1z"/><path className="ori-rim" fill="#c6b7a4" d="m51 94 1-19 12-1 3 22-7 8z"/>
        </svg>
      </div>
      <div className="ori-fold ori-fold-star ori-fold-star-one">✷</div><div className="ori-fold ori-fold-star ori-fold-star-two">✦</div>
    </div>
  );
}

export default function Origami() {
  const [index, setIndex] = useState(0);
  const [isOpen, setOpen] = useState(true);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const chapter = chapters[index];

  useEffect(() => {
    function restorePage() {
      const page = chapters.findIndex(item => `#fold-${item.id}` === window.location.hash);
      if (page === -1) return;
      setIndex(page);
      setOpen(true);
    }
    const frame = requestAnimationFrame(restorePage);
    window.addEventListener("hashchange", restorePage);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", restorePage);
    };
  }, []);

  function select(next: number) {
    if (!chapters[next]) return;
    setIndex(next);
    setOpen(true);
    // Keep a bookmark for sharing and browser Back without adding a history entry per page.
    const url = new URL(window.location.href);
    url.hash = `fold-${chapters[next].id}`;
    window.history.replaceState(window.history.state, "", url);
  }

  function turnWithKeys(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const next = event.key === "ArrowLeft" ? index - 1 : event.key === "ArrowRight" ? index + 1 : null;
    if (next === null || !chapters[next]) return;
    event.preventDefault();
    select(next);
    if (!(event.target instanceof Element)) return;
    if (event.target.closest(".ori-chapters")) {
      event.currentTarget.querySelectorAll<HTMLButtonElement>(".ori-chapters button")[next]?.focus({ preventScroll: true });
    } else if (event.target.closest(".ori-pagination") && (next === 0 || next === chapters.length - 1)) {
      // Focus the remaining action at the end stops, without jumping back to the top of the book.
      const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>(".ori-pagination button");
      buttons[next === 0 ? 1 : 0]?.focus({ preventScroll: true });
    }
  }
  return (
    <main id="main-content" className="origami-home" data-chapter={chapter.id}>
      <div className="ori-worktable" onKeyDown={turnWithKeys}>
        <header className="ori-masthead">
          <div className="ori-edition"><b aria-hidden="true">✳</b><span>量仔与奶蛙<br />手制立体书</span></div>
          <h1>奶家折纸册</h1>
          <p>四张纸 · 一整天<br /><span>THE POP–UP ALMANAC</span></p>
        </header>
        <div className="ori-book">
          <div className="ori-textleaf">
            <p className="ori-volume">VOL. 01 <span>沿折痕打开</span></p>
            <nav className="ori-chapters" aria-label="折纸册章节">
              {chapters.map((item, i) => (
                <button type="button" key={item.id} aria-pressed={index === i} onClick={() => select(i)}>
                  <time dateTime={item.time}>{item.time}</time><strong>{item.name}</strong>
                </button>
              ))}
            </nav>
            <div className="ori-content" aria-live="polite" aria-atomic="true">
              <p>第 {index + 1} 页 / 共 {chapters.length} 页</p>
              <h2>{chapter.title}</h2>
              <p>{chapter.copy}</p>
            </div>
            <Link href={chapter.href} prefetch={false} className="ori-action">{chapter.action} <span aria-hidden="true">↗</span></Link>
          </div>
          <figure className="ori-artleaf" data-open={isOpen}>
            <span className="ori-print-tag">CUT · FOLD · OPEN</span>
            <div
              id="ori-fold-stage"
              className="ori-stage"
              onTouchStart={({ touches }) => {
                swipe.current = touches.length === 1 ? { x: touches[0].clientX, y: touches[0].clientY } : null;
              }}
              onTouchCancel={() => { swipe.current = null; }}
              onTouchEnd={({ changedTouches }) => {
                const start = swipe.current;
                swipe.current = null;
                if (!start || !changedTouches.length) return;
                const dx = changedTouches[0].clientX - start.x;
                const dy = changedTouches[0].clientY - start.y;
                if (Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy) * 1.5) select(index - Math.sign(dx));
              }}
            >
              <PaperScene key={chapter.id} scene={chapter.id} />
            </div>
            <figcaption>
              <span>纸景 {String(index + 1).padStart(2, "0")} <strong>{chapter.name}</strong></span>
              <button type="button" aria-controls="ori-fold-stage" aria-expanded={isOpen} onClick={() => setOpen((value) => !value)}>
                <span aria-hidden="true">{isOpen ? "⌄" : "⌃"}</span>{isOpen ? "折回纸景" : "展开纸景"}
              </button>
            </figcaption>
          </figure>
        </div>
        <div className="ori-pagination" role="group" aria-label="翻页">
          <button type="button" disabled={index === 0} onClick={() => select(index - 1)}>← 上一页</button>
          <span className="ori-hint"><span>方向键翻页</span><span>轻扫纸景翻页</span></span>
          <button type="button" disabled={index === chapters.length - 1} onClick={() => select(index + 1)}>下一页 →</button>
        </div>
      </div>
    </main>
  );
}
