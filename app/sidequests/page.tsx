import type { Metadata } from "next";
import Link from "next/link";
import { rooms } from "../play/rooms";
import { roomArt } from "../play/room-art";
import styles from "./shelf.module.css";

export const metadata: Metadata = {
  title: "小工具 · 量仔主页",
  description: "混一段背景声、约一次跨时区会议，或翻看「我」App 的生活记录。休息时，来好奇游乐场画一张像素明信片。",
};

function RecordPlayer() {
  return <svg viewBox="0 0 320 144" fill="none">
    <g stroke="#7faf97" strokeWidth="3" strokeLinecap="round">
      {[8, 18, 34, 22, 11, 30, 50, 38, 14, 22, 37, 14, 4, 17, 32, 48, 30, 8, 24, 41, 12].map((v, i) =>
        <path key={i} d={`M${10 + i * 15} ${72-v}v${2*v}`} />)}
    </g>
    <rect x="82" y="23" width="156" height="106" rx="11" fill="#133d32" stroke="#102d24" strokeWidth="3" />
    <rect x="82" y="17" width="156" height="106" rx="11" fill="#b3dfc0" stroke="#102d24" strokeWidth="3" />
    <circle cx="143" cy="70" r="46" fill="#183931" />
    {[26,31,36,41].map(r => <circle key={r} cx="143" cy="70" r={r} stroke="#588678" />)}
    <circle cx="143" cy="70" r="19" fill="#ffb16e" />
    <circle cx="143" cy="70" r="4" fill="#183931" />
    <path d="M211 35v39l-19 22" stroke="#14352b" strokeWidth="6" />
    <path d="M211 35v39l-19 22" stroke="#fff6d5" strokeWidth="2" />
    <path d="M198 89l-12 13" stroke="#14352b" strokeWidth="10" />
    <circle cx="211" cy="35" r="8" fill="#ffb16e" stroke="#14352b" strokeWidth="3" />
    <circle cx="218" cy="107" r="5" fill="#14352b" />
  </svg>;
}

function Timezones() {
  return <svg viewBox="0 0 320 144" fill="none" stroke="#2c3869">
    <path d="M0 70h320M13 70Q80-46 167 70t140 0" strokeDasharray="3 5" />
    {[-1,0,1].map(index => (
      <g key={index} transform={`translate(${160 + index * 94} 70) scale(${index ? .78 : 1})`}>
        <circle cy="5" r="50" fill="#8795db" strokeWidth="3" />
        <circle r="50" fill={index ? "#ffefd0" : "#334477"} strokeWidth="3" />
        <g stroke={index ? "#2c3869" : "#ffefd0"} strokeWidth="3" strokeLinecap="round">
          {Array.from({ length: 12 }, (_, i) => <path key={i} d="M0 -38v-4" transform={`rotate(${i*30})`} />)}
          <path d="M0 0v-22" strokeWidth="5" transform={`rotate(${[80,230,320][index+1]})`} />
          <path d="M0 0l-27 16" />
        </g>
        <circle r="5" fill="#fa895a" />
      </g>
    ))}
  </svg>;
}

export default function Page() {
  return <main id="main-content" className={styles.page}>
    <div className={styles.wrap}>
      <header className={styles.intro}>
        <div>
          <p className={styles.kicker}>YIBIAO / THE LITTLE WEB</p>
          <h1>小工具</h1>
          <p className={styles.lede}>给工作配点声音，也给自己留点玩的时间。</p>
        </div>
        <nav aria-label="本页分区">
          <a href="#desk">日常工具</a>
          <a href="#play">好奇游乐场</a>
        </nav>
      </header>

      <section className={styles.grid} id="desk" aria-labelledby="desk-title">
        <div className={styles.sectionTitle}>
          <h2 id="desk-title">日常工具</h2><span>在浏览器中运行</span>
        </div>
        <Link href="/sound-room" className={styles.card}>
          <div className={styles.art} data-tone="mint" aria-hidden="true"><RecordPlayer /></div>
          <div className={styles.cardBody}>
            <h3>声音角落</h3>
            <p>让雨声盖过窗外的车声。混合四种环境音，开一段专注计时。</p>
          </div>
        </Link>
        <Link href="/time-desk" className={styles.card}>
          <div className={styles.art} data-tone="sky" aria-hidden="true"><Timezones /></div>
          <div className={styles.cardBody}>
            <h3>时差桌</h3>
            <p>同时对照最多五座城市，找出共同工作时段，复制会议时间。</p>
          </div>
        </Link>
        <Link href="/wo" className={styles.card}>
          <div className={styles.art} data-tone="apricot" aria-hidden="true" />
          <div className={styles.cardBody}>
            <h3>我 · 网页回顾</h3>
            <p>在本机打开「我」App 的记录，沿着时间轴重温一天。</p>
          </div>
        </Link>
      </section>

      <section className={styles.grid} id="play" aria-labelledby="play-title">
        <div className={styles.sectionTitle}>
          <h2 id="play-title">好奇游乐场</h2><Link href="/play">去游乐场挑一扇门</Link>
        </div>
        {rooms.map(room => <Link key={room.key} href={room.href} className={styles.card}>
          <div className={styles.art} data-tone={room.tone}>{roomArt[room.key]}</div>
          <div className={styles.cardBody}><h3>{room.title}</h3><p>{room.note}</p></div>
        </Link>)}
      </section>
      <details className={styles.credits}>
        <summary>工具灵感</summary>
        <p>声音与计时的灵感来自 <a href="https://mynoise.net/" rel="noreferrer" target="_blank">myNoise</a> 和 <a href="https://pomofocus.io/" rel="noreferrer" target="_blank">Pomofocus</a>，跨时区排期参考了 <a href="https://www.timeanddate.com/worldclock/meeting.html" rel="noreferrer" target="_blank">timeanddate</a>。</p>
      </details>
    </div>
  </main>;
}
