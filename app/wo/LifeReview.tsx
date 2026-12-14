"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { readArchive, type LifeArchive, type Episode } from "./archive";

import DayComparison from "./DayComparison";
import { sourceName, assertionName, findEpisodes } from "./review";

const formatTime = (ms: number, timeZone: string) => new Intl.DateTimeFormat('zh-CN', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ms);
const formatSnapshot = (ms: number, timeZone: string) => new Intl.DateTimeFormat('zh-CN', { timeZone, dateStyle: 'medium', timeStyle: 'short' }).format(ms);

export default function LifeReview() {
  const [archive, setArchive] = useState<LifeArchive | null>(null);
  const [date, setDate] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Episode | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const film = useRef<HTMLDivElement>(null);
  const request = useRef(0);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    const clearOnLeave = () => { request.current++; controller.current?.abort(); setArchive(null); setSelected(null); setQuery(""); setDate(""); setStatus(""); setLoading(false); };
    const returned = (event: PageTransitionEvent) => { if (event.persisted) clearOnLeave(); };
    window.addEventListener('pagehide', clearOnLeave);
    window.addEventListener('pageshow', returned);
    return () => { controller.current?.abort(); window.removeEventListener('pagehide', clearOnLeave); window.removeEventListener('pageshow', returned); };
  }, []);
  function clear() {
    request.current++; controller.current?.abort(); setArchive(null); setSelected(null); setQuery(""); setDate(""); setStatus("本页记录已清空。"); setLoading(false);
  }
  async function choose(files: FileList | null) {
    if (!files?.length) return;
    const current = ++request.current;
    controller.current?.abort(); controller.current = new AbortController();
    setArchive(null); setSelected(null); setDate(""); setQuery(""); setLoading(true); setStatus("正在读取并校验所选文件…");
    try {
      const value = await readArchive(Array.from(files, file => ({ path: file.webkitRelativePath || file.name, size: file.size, text: () => file.text() })), {
        signal: controller.current.signal,
        onProgress: (done, total) => { if (current === request.current) setStatus(`正在校验日期 ${done} / ${total}`); },
      });
      if (current !== request.current) return;
      setArchive(value); setDate(value.days[0]?.date || "");
      setStatus(`已载入 ${value.days.length} 天${value.memory ? "及已有记忆" : ""}。${value.warnings.length ? `有 ${value.warnings.length} 项文件或覆盖提示。` : ""}`);
    } catch (error) { if (current === request.current) setStatus(error instanceof Error && error.name !== 'AbortError' ? error.message : "已停止读取。"); }
    finally { if (current === request.current) setLoading(false); }
  }
  const day = archive?.days.find(item => item.date === date);
  const index = archive?.days.findIndex(item => item.date === date) ?? -1;
  const { results, total } = useMemo(() => findEpisodes(archive?.days ?? [], query), [archive, query]);
  function showDay(next: string, episode?: Episode) {
    setDate(next);
    setSelected(episode ?? null);
    setQuery("");
    requestAnimationFrame(() => {
      const target = episode ? film.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]') : heading.current;
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "center", inline: "center" });
    });
  }
  const memory = archive?.memory;
  return <>
    <section className="wo-import" aria-label="选择自己的记录"><div><h2>从自己的记录开始</h2><p>选择导出并解压的 <code>wo</code> 文件夹，或单独选择日记录 JSON。文件仅在本页内存读取，关闭或离开页面后清空。</p></div><div className="wo-import-actions"><label className="wo-file-button">选择记录文件夹<input type="file" multiple disabled={loading} {...{ webkitdirectory: "" } as React.InputHTMLAttributes<HTMLInputElement>} onChange={event => { void choose(event.target.files); event.target.value = ""; }} /></label><label className="wo-file-button secondary">选择 JSON 文件<input type="file" multiple accept=".json,application/json" disabled={loading} onChange={event => { void choose(event.target.files); event.target.value = ""; }} /></label>{(archive || loading) && <button type="button" onClick={clear}>{loading ? "停止读取" : "清空本页记录"}</button>}</div></section>
    <p className="wo-status" role="status" aria-live="polite">{status || "无需登录，也不需要填写 GitHub 令牌或 AI 密钥。"}</p>
    {!archive && !loading && (
      <section className="wo-empty">
        <p className="wo-eyebrow">第一次回顾</p>
        <h2>选好文件，就能翻到那一天</h2>
        <ol className="wo-guide">
          <li><strong>只想看一天</strong>在 <code>wo/days</code> 下选取以日期命名的 JSON。可以多选，跨天查找片段。</li>
          <li><strong>想核对整段记录</strong>选择解压后的 <code>wo</code> 文件夹，保留索引、日记录和分片的目录结构。</li>
          <li><strong>想回看某个瞬间</strong>试着搜“位置 收藏”或日期。点中结果，时间轴会直接停在对应的片段。</li>
        </ol>
        <details>
          <summary>如何从「我」App 准备文件？</summary>
          <p>开启数据互通后，从自己的私有数据仓库下载同一提交的归档并解压。完整文件夹包含索引、日期文件、可能存在的分片和记忆。</p>
          <p>单独选择日文件时，无法核对归档是否完整。若日记录由多个分片组成，请改选整个文件夹。同步文件不含照片原图。</p>
          <a href="https://github.com/yibiaowangsd/myapp/blob/main/docs/ChatGPT_Data_Link.md" target="_blank" rel="noreferrer">查看 App 数据互通说明</a>
        </details>
      </section>
    )}
    {archive && <>
      {archive.warnings.length > 0 && <details className="wo-warnings" open><summary>文件与覆盖提示（{archive.warnings.length}）</summary><ul>{archive.warnings.map((warning, i) => <li key={i}>{warning}</li>)}</ul></details>}
      {archive.pendingDates.length > 0 && <p className="wo-warning">待更新日期：{archive.pendingDates.join('、')}。这些日期可能仍是旧快照，不能按最新状态理解。</p>}
      {archive.days.length > 0 && <div className="wo-toolbar"><div className="wo-date-nav"><button type="button" aria-label="较早的记录日" disabled={!archive.days[index + 1]} onClick={() => { setDate(archive.days[index + 1].date); setSelected(null); }}>较早一天</button><label>回顾日期<select value={date} onChange={event => { setDate(event.target.value); setSelected(null); }}>{archive.days.map(item => <option value={item.date} key={item.date}>{item.date}</option>)}</select></label><button type="button" aria-label="较新的记录日" disabled={index <= 0} onClick={() => { setDate(archive.days[index - 1].date); setSelected(null); }}>较新一天</button></div><label className="wo-search">搜索所有已载入日期<input type="search" placeholder="日期、片段、来源或收藏" autoComplete="off" spellCheck={false} value={query} onChange={event => setQuery(event.target.value)} /></label></div>}
      {query.trim() && <section className="wo-search-results"><h2>跨日搜索 · {total} 项片段</h2>{results.map(({ date: foundDate, episode }) => <button type="button" key={foundDate + episode.id} onClick={() => { showDay(foundDate, episode); }}><time>{foundDate}</time><strong>{episode.title}</strong><span>{assertionName(episode.assertion)}</span></button>)}{!total && <p>当前文件中没有匹配片段。没有记录不代表没有活动。</p>}{total > 100 && <p>显示前100项，请增加关键词缩小范围。</p>}</section>}
      {day && <><section className="wo-day-heading"><div><p className="wo-eyebrow">{day.date} · {day.timeZone}</p><h2 ref={heading} tabIndex={-1}>{day.headline || "这一天的片段"}</h2>{day.summary.map((line, i) => <p key={i}>{line}</p>)}</div><div className="wo-snapshot"><span>{day.verified ? "已核对索引哈希" : "单日文件 · 未经索引校验"}</span><span>记录快照：{formatSnapshot(day.asOfMs, day.timeZone)}</span>{day.pending && <strong>待更新的历史快照</strong>}</div></section>
      <div className="wo-metrics">{day.metrics.map(metric => <div key={metric.key}><span>{metric.label}</span><strong>{metric.value === null ? "未知" : metric.value.toLocaleString('zh-CN')}<small>{metric.value === null ? "" : metric.unit}</small></strong></div>)}</div>
      <section className="wo-timeline-section" aria-labelledby="wo-film-title"><div className="wo-section-heading"><h2 id="wo-film-title">生活片段</h2><p>点击片段查看来源。聚焦后可用左右键逐个浏览。</p></div><div className="wo-film" ref={film} key={day.date} role="region" onKeyDown={event => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        const items = Array.from(event.currentTarget.querySelectorAll("button"));
        if (!items.length) return;
        event.preventDefault();
        const cursor = items.indexOf(event.target as HTMLButtonElement);
        const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1
          : cursor + (event.key === "ArrowLeft" ? -1 : 1);
        items[Math.min(items.length - 1, Math.max(next, 0))].focus();
      }} aria-label={`${day.date} 生活时间轴`} tabIndex={0}>{day.episodes.map((episode, i) => <button className={`wo-event ${i % 2 ? "below" : "above"}`} key={episode.id} type="button" onClick={() => setSelected(episode)} aria-pressed={selected === episode}><time>{formatTime(episode.startMs, day.timeZone)} — {formatTime(episode.endMs, day.timeZone)}</time><strong>{episode.title}</strong><span>{assertionName(episode.assertion)}{episode.favorite ? " · 已收藏" : ""}</span><small>{Math.max(0, Math.round((episode.endMs - episode.startMs) / 60000))} 分钟</small></button>)}{!day.episodes.length && <p className="wo-no-events">当前文件没有生活片段。请结合来源覆盖情况理解，不代表当天没有活动。</p>}</div></section>
      {selected && <section className="wo-detail" aria-label="片段详情"><div><h2>{selected.title}</h2><button type="button" onClick={() => setSelected(null)}>关闭详情</button></div><p>{formatTime(selected.startMs, day.timeZone)} — {formatTime(selected.endMs, day.timeZone)} · {assertionName(selected.assertion)}</p><p>来源：{selected.sources.map(sourceName).join('、') || "未注明"}</p>{selected.qualityFlags.length > 0 && <p>质量标记：{selected.qualityFlags.join('、')}</p>}<p>本页仅呈现记录文件已有的内容，不将推测改写为确认事实。</p></section>}
      <details className="wo-coverage"><summary>当天事实与来源覆盖</summary><div>{day.facts.map(fact => <p key={fact.id}><span>{assertionName(fact.assertion)}</span> {fact.value}</p>)}<ul>{day.coverage.map((item, i) => <li key={i}>{sourceName(item.source)}：{item.available ? "有来源覆盖" : "缺少来源覆盖"}</li>)}</ul>{day.warnings.map((warning, i) => <p className="wo-warning" key={i}>{warning}</p>)}</div></details></>}
      <DayComparison days={archive.days} current={date} onSelect={showDay} />
      <section className="wo-memory"><div className="wo-section-heading"><h2>已有记忆与回顾</h2><span>保留原有依据日期</span></div>{!memory ? <p>本次文件没有可读取的记忆，不能据此判断手机中是否存在记忆。</p> : <><div className="wo-memory-grid"><article><h3>本人填写的偏好</h3><p className="wo-preserve">{memory.notes || "当前快照未填写偏好。"}</p></article><article><h3>已有 AI 回顾</h3>{memory.review ? <><p className="wo-preserve">{memory.review.text}</p><small>截至 {memory.review.throughDate} · {memory.review.model}</small><p>依据：{memory.review.dates.join('、')}</p></> : <p>当前快照没有回顾。</p>}</article></div><h3>历史观察 · AI 推断</h3><ul className="wo-observations">{memory.observations.map((observation, i) => <li key={i}><p>{observation.text}</p><small>依据：{observation.dates.join('、')}</small>{observation.dates.some(item => !archive.days.some(day => day.date === item)) && <small>部分依据日期未包含在本次有效文件中。</small>}</li>)}</ul>{!memory.observations.length && <p>当前快照没有历史观察。</p>}<p>观察属于已有 AI 推断，本页不生成新结论，也不会把文件自动写入 ChatGPT 账号记忆。</p></>}</section>
    </>}
  </>;
}
