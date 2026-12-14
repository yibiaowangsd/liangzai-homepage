import type { Metadata } from "next";
import Link from "next/link";
import { roomArt } from "./room-art";
import Surprise from "./Surprise";
import { rooms } from "./rooms";
import styles from "./play.module.css";

export const metadata: Metadata = {
  title: "好奇游乐场 · 量仔主页",
  description: "这里有一只等你来玩的站宠、每天不同的星阵谜题，以及可以寄出去的像素明信片。",
};

export default function Page() {
  return <main className={styles.page} id="main-content">
    <div className={styles.wrap}>
      <header className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.kicker}><Link href="/sidequests">小工具</Link> / THE PLAYROOM</p>
          <h1>好奇<span>游乐场</span></h1>
          <p className={styles.intro}>找团团捉星星，点亮今天的星阵，或去邮局画一张明信片。</p>
          <Surprise />
        </div>
        <svg viewBox="0 0 430 298" className={styles.heroArt} aria-hidden="true">
          <defs><pattern id="play-dot-field" width="19" height="19" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1.4" fill="#8171a9" /></pattern></defs>
          <rect x="4" y="4" width="422" height="290" rx="36" fill="url(#play-dot-field)" opacity=".35"/>
          <ellipse cx="220" cy="239" rx="169" ry="31" fill="none" stroke="#7b639f" strokeWidth="2" strokeDasharray="3 6"/>
          <g transform="rotate(-12 128 154)">
            <rect x="61" y="115" width="117" height="117" rx="29" fill="#fb8eb6" stroke="#261b3b" strokeWidth="6"/>
            <rect x="58" y="108" width="117" height="117" rx="29" fill="#ffbfd6" stroke="#261b3b" strokeWidth="6"/>
            <path d="M102 156q-8-17 0-20 6 12 14 12m12-2q5-14 18-17-2 15-9 22m15 25q15-13 19-5 4 9-14 19" fill="#83baa6" stroke="#354a46" strokeWidth="3" strokeLinejoin="round"/><path d="M82 173c3-16 17-25 35-25 21 0 36 11 40 29 5 18-9 24-39 24-28 0-40-8-36-28Z" fill="#b7dbc5" stroke="#354a46" strokeWidth="3"/>
            <path d="M102 174h1m27 0h1m-18 7q4 5 8 0" stroke="#354a46" strokeWidth="4" strokeLinecap="round"/>
          </g>
          <g transform="rotate(12 303 177)">
            <rect x="223" y="127" width="146" height="112" rx="18" fill="#a394f5" stroke="#261b3b" strokeWidth="6"/>
            <rect x="223" y="120" width="146" height="112" rx="18" fill="#c1b8ff" stroke="#261b3b" strokeWidth="6"/>
            <rect x="239" y="135" width="114" height="82" rx="4" fill="#332557"/>
            <path d="M242 195h13v-12h14v-17h13v15h13v9h14v-16h14v12h14v10h13v18H242Z" fill="#9e8de5"/>
            <path d="M309 150h11v11h-11zm19 9h6v6h-6zm-42-15h5v5h-5z" fill="#f8d97b"/>
          </g>
          <g transform="rotate(11 221 111)">
            <rect x="172" y="45" width="99" height="111" rx="22" fill="#b6d15e" stroke="#261b3b" strokeWidth="6"/>
            <rect x="168" y="39" width="99" height="111" rx="22" fill="#e2f88f" stroke="#261b3b" strokeWidth="6"/>
            <path d="M216 61v65m-32-32h65m-55-22 46 46m-46 0 46-46" stroke="#4c5e33" strokeWidth="2" strokeLinecap="round"/>
            <circle cx="217" cy="94" r="14" fill="#29342a"/>
            <circle cx="217" cy="94" r="4" fill="#eff7be"/>
          </g>
          <path d="M57 53v29M42 67h29m269-26v28m-14-14h28m43 115v19m-10-9h20" stroke="#f7dc9c" strokeWidth="2.3" strokeLinecap="round"/>
          <circle cx="277" cy="264" r="3" fill="#f7dc9c"/><circle cx="159" cy="260" r="2.5" fill="#f7dc9c"/>
        </svg>
      </header>
      <section className={styles.rooms} aria-label="游乐项目">
        {rooms.map(room => <Link key={room.key} href={room.href} data-tone={room.tone} className={styles.card}>
          <div className={styles.cardArt}>{roomArt[room.key]}</div>
          <div className={styles.cardBody}><p>{room.type}</p><h2>{room.title}</h2><span>{room.note}</span></div>
        </Link>)}
      </section>
      <footer className={styles.foot}>
        <p>宠物和每日谜题的进度保存在当前浏览器。明信片画完记得下载或复制链接。</p>
        <details><summary>创作灵感</summary><p>从 <a href="https://poki.com/" target="_blank" rel="noreferrer">Poki</a> 的打开即玩、<a href="https://support.chess.com/en/articles/8708990-how-does-the-daily-puzzle-work" target="_blank" rel="noreferrer">Chess.com</a> 的每日谜题和 <a href="https://www.piskelapp.com/" target="_blank" rel="noreferrer">Piskel</a> 的浏览器像素画获得灵感。玩法和画面为本站实现。</p></details>
      </footer>
    </div>
  </main>;
}
