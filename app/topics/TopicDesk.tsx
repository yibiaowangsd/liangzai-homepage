"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import type topicIndex from "./topic-index.json";
import { unreadEvents } from "../../news/topics.js";
import { compactTerm, queryTerms } from "../research/query";
import { changeReadState, readTracking, TRACKING_KEY, type TopicTracking } from "./tracking";

type Topic = typeof topicIndex.topics[number];
type TopicEvent = Topic["events"][number];
type TopicSummary = Pick<Topic, "slug" | "name" | "category" | "description" | "sources"> & {
  latest: Pick<TopicEvent, "title" | "date" | "slug"> | null;
  events: Pick<TopicEvent, "id" | "version">[];
};
type Props =
  | { summaries: TopicSummary[]; topic?: never; children?: never }
  | { summaries?: never; topic: Topic; children?: ReactNode };
const empty: TopicTracking = { followed: false, seen: {} };
const reportStatus: Record<string, string> = { Confirmed: "原报告：已确认", Lead: "线索待验证", Probable: "缺陷确认，攻击待推导", "Proof gap": "证明缺口", Withdrawn: "已撤回" };

export default function TopicDesk({ topic, summaries, children }: Props) {
  const [tracking, setTracking] = useState<Record<string, TopicTracking>>({});
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [onlyFollowed, setOnlyFollowed] = useState(false);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const read = () => { try { setTracking(readTracking(localStorage.getItem(TRACKING_KEY))); } catch { setNotice("浏览器无法保存阅读进度，本次仍可正常阅读。"); } };
    read();
    window.addEventListener("storage", read);
    return () => window.removeEventListener("storage", read);
  }, []);
  function save(slug: string, value: TopicTracking) {
    const next = { ...tracking, [slug]: value };
    setTracking(next);
    try { localStorage.setItem(TRACKING_KEY, JSON.stringify(next)); setNotice("已保存在当前浏览器。"); } catch { setNotice("本次操作已生效，但浏览器无法保存阅读进度。"); }
  }
  const terms = queryTerms(query);
  function matches(value: string) {
    if (!terms.length) return true;
    const text = compactTerm(value);
    return terms.every(term => text.includes(term));
  }
  if (!topic) {
    const topics = summaries.filter(item => (!onlyFollowed || tracking[item.slug]?.followed) && matches(`${item.name} ${item.category} ${item.description} ${item.sources.map(source => source.name).join(" ")}`));
    return <>
      <div className="dossier-toolbar">
        <label>查找专题<input type="search" value={query} placeholder="算法、协议或项目" onChange={event => setQuery(event.target.value)} /></label>
        <button type="button" aria-pressed={onlyFollowed} onClick={() => setOnlyFollowed(value => !value)}>
          {onlyFollowed ? "显示全部专题" : "只看我追踪的"}
        </button>
        <span role="status">{notice || "追踪和阅读进度仅保存在当前浏览器。"}</span>
      </div>
      <div className="dossier-grid">{topics.map(item => {
        const state = tracking[item.slug] || empty;
        const unread = unreadEvents(item.events, state.seen).length;
        const { latest } = item;
        return <article className="dossier-card" key={item.slug}>
          <div>
            <div className="dossier-card-top">
              <span>{item.category}</span>
              <button type="button" aria-label={`${state.followed ? "取消追踪" : "追踪"}${item.name}`}
                aria-pressed={state.followed} onClick={() => save(item.slug, { ...state, followed: !state.followed })}>
                {state.followed ? "已追踪" : "追踪"}
              </button>
            </div>
            <h2><Link prefetch={false} href={`/topics/${item.slug}`}>{item.name}</Link></h2>
            <p>{item.description}</p>
          </div>
          {latest && <div className="dossier-latest">
            <time dateTime={latest.date}>{latest.date}</time>
            <Link prefetch={false} href={`/news/${latest.slug}?date=${latest.date}`}>{latest.title}</Link>
          </div>}
          <div className="dossier-card-foot">
            <span>{item.events.length} 项进展 · {unread} 项未读</span>
            <Link prefetch={false} href={`/topics/${item.slug}`}>查看进展</Link>
          </div>
        </article>;
      })}</div>{!topics.length && <p className="dossier-empty">没有匹配的专题。可以切换到全部专题或更换关键词。</p>}
    </>;
  }
  const state = tracking[topic.slug] || empty;
  const unread = unreadEvents(topic.events, state.seen);
  const events = (onlyUnread ? unread : topic.events).filter(event =>
    matches(`${event.title} ${event.summary} ${event.sourceName} ${event.date}`)
  );
  const visibleUnread = unreadEvents(events, state.seen);
  const newerReports = topic.events.filter(event => event.date > topic.reportSnapshot.sourceUpdated.slice(0, 10));
  return <>
    <div className="dossier-toolbar">
      <label>查找进展<input type="search" value={query} maxLength={100} placeholder="标题、摘要、来源或日期"
        onChange={event => setQuery(event.target.value)} /></label>
      <button type="button" aria-pressed={state.followed} onClick={() => save(topic.slug, { ...state, followed: !state.followed })}>
        {state.followed ? "已追踪此专题" : "追踪此专题"}
      </button>
      <button type="button" aria-pressed={onlyUnread} onClick={() => setOnlyUnread(value => !value)}>
        {onlyUnread ? "显示全部进展" : `只看未读（${unread.length}）`}
      </button>
      <button type="button" disabled={!visibleUnread.length}
        onClick={() => save(topic.slug, changeReadState(state, visibleUnread, true))}>
        标记已读（{visibleUnread.length} 条）
      </button>
      <span role="status">显示 {events.length} / {topic.events.length} 条 · {notice || "仅标记当前筛选内的进展，阅读进度保存在本机。"}</span>
    </div>
    <div className="dossier-layout">
      <section aria-label="专题进展时间线">
        <p className="dossier-date-note">以下日期为本站收录时间。<a href="#dossier-evidence">查看来源与验证资料</a></p>
        <ol className="dossier-timeline">{events.map(event => {
          const read = state.seen[event.id] === event.version;
          return <li key={event.id} data-read={read}>
            <div className="dossier-event-meta">
              <time dateTime={event.date}>{event.date}</time><span>{read ? "已读" : "未读"}</span>
              {event.revisions.length > 1 && <span>报道有更新</span>}
              <button type="button" aria-label={`${read ? "标为未读" : "标为已读"} · ${event.title}`}
                onClick={() => save(topic.slug, changeReadState(state, [event], !read))}>
                {read ? "标为未读" : "标为已读"}
              </button>
            </div>
            <article>
              <h2><Link prefetch={false} href={`/news/${event.slug}?date=${event.date}`}>{event.title}</Link></h2>
              <p>{event.summary}</p>
              <div className="dossier-event-links">
                <span>{event.sourceName}</span>
                <Link prefetch={false} href={`/news/${event.slug}?date=${event.date}`}>阅读全文</Link>
                {event.sourceUrl && <a href={event.sourceUrl} target="_blank" rel="noreferrer">原始来源</a>}
              </div>
              {event.revisions.length > 1 && <details>
                <summary>本站报道记录（{event.revisions.length} 版）</summary>
                <ul>{event.revisions.map(revision => <li key={revision.version}>
                  <time>{revision.date}</time> <Link prefetch={false} href={`/news/${revision.slug}?date=${revision.date}`}>{revision.title}</Link>
                </li>)}</ul>
              </details>}
            </article>
          </li>;
        })}</ol>
        {!events.length && <p className="dossier-empty">
          {terms.length ? <>没有匹配的进展。<button type="button" onClick={() => { setQuery(""); setOnlyUnread(false); }}>清除筛选</button></> :
            onlyUnread ? "当前进展已全部读过。后续新增或报道修订会重新显示。" : "已建立专题，暂未收录相关报道。"}
        </p>}
      </section>
      <aside className="dossier-aside" id="dossier-evidence">
        <section>
          <h2>来源与验证</h2>
          {topic.sources.map(source => <a key={source.url} href={source.url} target="_blank" rel="noreferrer">{source.name}</a>)}
          {topic.algorithm && <a href={`/pqc-practice/index.html?algorithm=${topic.algorithm}`}>进入算法实验室</a>}
          <Link href="/news/subscribe">订阅日报</Link>
          {children}
        </section>
        {topic.candidates.length > 0 && <section>
          <h2>实验室报告快照</h2>
          <p>核对日期 {topic.reportSnapshot.reviewed}<br />来源更新于 {topic.reportSnapshot.sourceUpdated.slice(0, 10)}</p>
          {newerReports.length > 0 && <p className="dossier-caution">快照之后有 {newerReports.length} 项相关进展。请结合后续报道查阅原报告。</p>}
          <ul className="dossier-findings">
            {topic.reportSnapshot.findings.map(finding => <li key={finding.id}>
              <a href={finding.source_url} target="_blank" rel="noreferrer">{finding.id} · {finding.title}</a>
              <small>{reportStatus[finding.status] || finding.status} · {finding.updated}</small>
            </li>)}
          </ul>
          <p>以上结论来自外部报告，适用于报告注明的提交版本。</p>
        </section>}
      </aside>
    </div>
  </>;
}
