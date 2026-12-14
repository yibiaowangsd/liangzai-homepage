"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { narrationTracks, pages } from "../storybook/storyData";
import "./Radio.css";

const channels = [
  { dial: "08.10", time: "08:10", name: "一瓶早报", host: "奶蛙", tone: "sun", photo: "/assets/naiwa/read.webp", type: "新闻导读", headline: "今天先听哪一条？", script: "早安，我是奶蛙。每天早上八点十分，到报摊看看量仔整理的前沿简报。别急着数今天有几条，先看一眼：这是正式发布、草案，还是一次实验？想接着看，下面有今天的简报，里面也留着原始出处。", href: "/news", action: "读今日简报" },
  { dial: "12.30", time: "12:30", name: "量仔工坊", host: "量仔", tone: "mint", photo: "/assets/characters-v2/arsenal-liangzai-clean.webp", type: "实验前导", headline: "一把密钥，两端各得一份", script: "这里是量仔工坊。先在鲍勃那边生成密钥，再把公钥交给爱丽丝。爱丽丝用公钥封装，把密文发回去。最后，鲍勃用自己的私钥解封装。现在比一比：没有传过共享密钥，两边的结果一样吗？你可以去实验室亲手试一次。", href: "/pqc-practice", action: "去实验室动手" },
  { dial: "18.00", time: "18:00", name: "奶CA接线室", host: "奶蛙与量仔", tone: "rose", photo: "/assets/naiwa/mail.webp", type: "领证指南", headline: "为什么证书上不该出现私钥？", script: "奶CA接线室，您好。申请证书时，先在本地生成密钥，再交上带公钥的证书签名请求，简称 CSR。奶CA用自己的私钥签发证书。领到以后，看看证书里写了谁、什么时候到期、谁签的。别把自己的私钥交给奶CA。传统证书和抗量子证书两条路线，都能到柜台练习。", href: "/naiwa-certificate", action: "去奶CA柜台" },
  { dial: "21.30", time: "21:30", name: "睡前留声机", tone: "moon", type: "绘本旁白", href: "/storybook", action: "在绘本中打开这一页", story: true },
] as const;

type Playback = "idle" | "starting" | "playing" | "paused" | "finished" | "unavailable";

export default function Radio() {
  const [index, setIndex] = useState(0);
  const [track, setTrack] = useState(1);
  const [playback, setPlayback] = useState<Playback>("idle");
  const audio = useRef<HTMLAudioElement | null>(null);
  // React clears DOM refs before passive unmount effects. Pause the outgoing
  // player here as well, including when following a link while it is playing.
  const attachPlayer = useCallback((node: HTMLAudioElement | null) => {
    audio.current?.pause();
    audio.current = node;
  }, []);
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  const generation = useRef(0);
  const startDeadline = useRef<number | undefined>(undefined);
  const channel = channels[index];
  const story = "story" in channel;
  const page = pages[track];
  const running = playback === "starting" || playback === "playing";

  const stop = () => {
    generation.current += 1;
    window.clearTimeout(startDeadline.current);
    startDeadline.current = undefined;
    audio.current?.pause();
    if (utterance.current) {
      const voice = utterance.current;
      voice.onstart = null;
      voice.onend = null;
      voice.onerror = null;
      utterance.current = null;
      window.speechSynthesis.cancel();
    }
  };

  useEffect(() => {
    const pageExit = () => {
      stop();
      setPlayback("idle");
    };
    window.addEventListener("pagehide", pageExit);
    // Some browsers populate the device voice list asynchronously on first access.
    try { window.speechSynthesis?.getVoices(); } catch { /* Voice access may be restricted. */ }
    return () => {
      window.removeEventListener("pagehide", pageExit);
      stop();
    };
  }, []);

  function tune(next: number) {
    if (next === index) return;
    stop();
    setPlayback("idle");
    setIndex(next);
  }

  function pickTrack(next: number) {
    if (!pages[next] || next === track) return;
    stop();
    setPlayback("idle");
    setTrack(next);
  }

  function toggle() {
    if (story) return;
    if (running) {
      stop();
      setPlayback("idle");
      return;
    }
    stop();
    const token = generation.current;
    const settle = (status: Playback) => {
      if (generation.current !== token) return;
      window.clearTimeout(startDeadline.current);
      startDeadline.current = undefined;
      setPlayback(status);
    };
    setPlayback("starting");
    startDeadline.current = window.setTimeout(() => {
      if (generation.current !== token) return;
      stop();
      setPlayback("unavailable");
    }, 10_000);
    if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
      settle("unavailable");
      return;
    }
    try {
      const synthesis = window.speechSynthesis;
      const zh = synthesis.getVoices().find((v) => v.localService && /^zh(?:[-_]|$)/i.test(v.lang));
      if (!zh) {
        settle("unavailable");
        return;
      }
      const voice = new SpeechSynthesisUtterance(channel.script);
      voice.lang = zh.lang;
      voice.voice = zh;
      voice.rate = 0.93;
      voice.onstart = () => settle("playing");
      voice.onend = () => settle("finished");
      voice.onerror = () => settle("unavailable");
      utterance.current = voice;
      synthesis.speak(voice);
    } catch {
      settle("unavailable");
    }
  }

  const status = playback === "unavailable"
    ? story ? "旁白未能加载，可重试或阅读下方文字。" : "未能播放本地中文语音，可阅读下方文字或收听绘本原声。"
    : playback === "paused" ? "已暂停"
    : playback === "playing" ? "正在播放"
    : playback === "starting" ? "准备播放"
    : playback === "finished" ? "播放完毕"
    : story ? "选好一页，按播放键收听。" : "已调台 · 未播放";

  return (
    <main id="main-content" className="milk-fm" data-tone={channel.tone} data-playing={playback === "playing" ? "yes" : undefined}>
      <div className="milk-fm-frame">
        <header className="milk-fm-header">
          <p className="milk-fm-kicker"><span /> LIANGZAI RADIO / 点播</p>
          <span className="milk-fm-stamp">自选节目<br />四个波段</span>
          <h1><span>FM <i>{channel.time}</i></span>奶家电台</h1>
          <p className="milk-fm-intro">转一下，从抗量子早报调到睡前绘本。</p>
        </header>

        <div className="milk-fm-console">
          <section className="milk-fm-tuner" aria-labelledby="milk-fm-dial-title">
            <p id="milk-fm-dial-title" className="milk-fm-label">01 / 选台 TUNE</p>
            <div className="milk-fm-display">
              <span>CH {String(index + 1).padStart(2, "0")}</span>
              <strong>{channel.dial}</strong>
              <span className="milk-fm-signal" aria-hidden="true"><i /><i /><i /><i /></span>
            </div>
            <button className="milk-fm-knob" type="button" onClick={() => tune((index + 1) % channels.length)} aria-label="旋钮：换到下一频道" title="点击旋钮换台">
              <span className="milk-fm-knob-body" aria-hidden="true" style={{ transform: `rotate(${-105 + index * 70}deg)` }}><i /></span>
            </button>
            <label className="milk-fm-sr" htmlFor="milk-fm-tune">频道刻度</label>
            <input id="milk-fm-tune" className="milk-fm-range" type="range" min="0" max={channels.length - 1} step="1" value={index} aria-valuetext={`${channel.time} ${channel.name}`} onChange={(e) => tune(e.currentTarget.valueAsNumber)} />
            <fieldset className="milk-fm-bands">
              <legend className="milk-fm-sr">选择节目</legend>
              {channels.map((item, i) => (
                <label className="milk-fm-band" key={item.time}>
                  <input className="milk-fm-sr" name="milk-fm-band" type="radio" checked={i === index} onChange={() => tune(i)} />
                  <span><time dateTime={item.time}>{item.time}</time>{item.name}</span>
                </label>
              ))}
            </fieldset>
            <div className="milk-fm-speaker" aria-hidden="true" />
            <p className="milk-fm-device">QUANTUM STAR &nbsp; / &nbsp; RECEIVER No. 04</p>
          </section>

          <section className="milk-fm-programme" aria-labelledby="milk-fm-current">
            <div className="milk-fm-programme-top">
              <p className="milk-fm-label">02 / 今日节目单</p>
              <span>{channel.type}{story && ` · 第 ${track + 1} / ${pages.length} 页`}</span>
            </div>
            <div className="milk-fm-stage">
              <div className="milk-fm-stage-copy">
                <p>{channel.time} · {channel.name}</p>
                <h2 id="milk-fm-current" aria-live="polite">{story ? page.title : channel.headline}</h2>
                <span>{story ? page.chapter : `主持 / ${channel.host}`}</span>
              </div>
              {story
                ? <img className="milk-fm-story-image" src={page.image} alt={page.alt} width="1600" height="900" />
                : <div className="milk-fm-portrait" aria-hidden="true"><img src={channel.photo} alt="" width="760" height="1140" /></div>}
            </div>
            <div className="milk-fm-transport">
              {story ? (
                <>
                  <div className="milk-fm-tracks">
                    <button type="button" onClick={() => pickTrack(track - 1)} disabled={track === 0} aria-label="上一页旁白">‹</button>
                    <select aria-label="选择绘本旁白" value={track} onChange={event => pickTrack(Number(event.currentTarget.value))}>
                      {pages.map((item, i) => <option key={item.image} value={i}>{i + 1} · {item.title}</option>)}
                    </select>
                    <button type="button" onClick={() => pickTrack(track + 1)} disabled={track === pages.length - 1} aria-label="下一页旁白">›</button>
                  </div>
                  <audio
                    ref={attachPlayer}
                    key={track}
                    aria-label={`${page.title}旁白`}
                    controls
                    preload="none"
                    src={narrationTracks[track]}
                    onPlaying={event => { if (event.currentTarget === audio.current) setPlayback("playing"); }}
                    onWaiting={event => { if (event.currentTarget === audio.current) setPlayback("starting"); }}
                    onPause={event => {
                      const media = event.currentTarget;
                      if (media === audio.current && !media.error && !media.ended) setPlayback("paused");
                    }}
                    onEnded={event => { if (event.currentTarget === audio.current) setPlayback("finished"); }}
                    onError={event => { if (event.currentTarget === audio.current) setPlayback("unavailable"); }}
                  />
                  {playback === "unavailable" &&
                    <button type="button" className="milk-fm-play" onClick={() => { setPlayback("idle"); audio.current?.load(); }}>重新加载</button>}
                </>
              ) : (
                <button type="button" onClick={toggle} className="milk-fm-play">
                  <span aria-hidden="true">{running ? "■" : "▶"}</span>
                  {running ? "停止播放" : "播放节目"}
                </button>
              )}
              <p role="status">{status}</p>
              {!story && playback === "unavailable" &&
                <button type="button" onClick={() => tune(channels.length - 1)} className="milk-fm-fallback">转到睡前留声机</button>}
            </div>
            <div className="milk-fm-transcript">
              <h3>{story ? "绘本文字" : "节目文字"}</h3>
              <p>{story ? page.body : channel.script}</p>
              {story && <blockquote>{page.quote}</blockquote>}
            </div>
            <Link className="milk-fm-route" prefetch={false} href={story ? `${channel.href}?page=${track + 1}` : channel.href}>{channel.action}<span aria-hidden="true">↗</span></Link>
          </section>
        </div>

        <footer className="milk-fm-footer">
          <p>选台和翻页后，按播放键收听。绘本使用本站旁白，其他节目使用设备上的本地中文语音。</p>
          <Link href="/about">关于这间电台 ↗</Link>
        </footer>
      </div>
    </main>
  );
}
