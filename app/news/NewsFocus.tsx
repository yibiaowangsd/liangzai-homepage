"use client";

import { useState } from "react";
import Link from "next/link";
import { newsStoryHref } from "./navigation";
import { interests, rankFocus, type FocusStory } from "./focus";
import { saveFocus, useFocus } from "./useFocus";

export default function NewsFocus({ stories, listing }: { stories: FocusStory[]; listing: string }) {
  const settings = useFocus();
  const [editing, setEditing] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [temporary, setTemporary] = useState(false);
  const active = settings.directions.length > 0 || !!settings.keyword;
  const matches = active ? rankFocus(stories, settings).filter(entry => entry.match) : [];

  function update(directions: string[], keyword: string) {
    setTemporary(!saveFocus({ directions, keyword: keyword.trim() }));
    setShowAll(false);
    setEditing(false);
  }

  return (
    <section className="news-focus" id="focus" aria-labelledby="focus-heading">
      <div className="news-focus-top">
        <h2 id="focus-heading">我的关注</h2>
        <span role="status">{active
          ? matches.length ? `当前列表有 ${matches.length} 条相关动态` : "当前列表暂无相关动态"
          : "按研究方向选读"}</span>
        <button type="button" aria-expanded={editing} aria-controls="focus-form"
          onClick={() => setEditing(!editing)}>
          {editing ? "取消" : active ? "调整关注" : "选择方向"}
        </button>
      </div>
      {temporary && <p role="status">浏览器无法保存选择，本次仍可选读。</p>}
      <div id="focus-form" hidden={!editing}>
        {editing && <form onSubmit={event => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          update(data.getAll("interest").map(String), String(data.get("keyword") || ""));
        }}>
          <p>可多选。按标题和摘要中的关键词匹配，首页简报优先展示相关内容。偏好仅保存在此浏览器。</p>
          <div className="news-interests">
            {interests.map(({ id, label }) => <label key={id}>
              <input type="checkbox" name="interest" value={id} defaultChecked={settings.directions.includes(id)} />
              {label}
            </label>)}
          </div>
          <div className="news-focus-apply">
            <label>自选关键词<input type="search" name="keyword" maxLength={32} defaultValue={settings.keyword}
              placeholder="选填，如 PQMagic" autoComplete="off" /></label>
            <button type="submit">应用</button>
            {active && <button type="button" onClick={() => update([], "")}>清空关注</button>}
          </div>
        </form>}
      </div>
      {matches.length > 0 && <>
        <ol>
          {matches.slice(0, showAll ? matches.length : 3).map(({ item, match }, index) => match && <li key={item.slug}>
            <span>{match.source === "title" ? "标题" : "摘要"}含「{match.term}」</span>
            <div>
              <Link className="focus-title" prefetch={false} href={newsStoryHref(item.slug, listing)}>{item.title}</Link>
              {matches.findIndex(row => row.match?.question === match.question) === index && <p>
                {match.question} <Link prefetch={false} href={match.href}>
                  {match.href.startsWith("/research") ? "查阅研究" : "查阅知识库"}
                </Link>
              </p>}
            </div>
          </li>)}
        </ol>
        {matches.length > 3 && <button type="button" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>
          {showAll ? "收起" : `展开其余 ${matches.length - 3} 条`}
        </button>}
      </>}
    </section>
  );
}
