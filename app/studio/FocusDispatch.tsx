"use client";

import Link from "next/link";
import { newsStoryHref } from "../news/navigation";
import { rankFocus, type FocusStory } from "../news/focus";
import { useFocus } from "../news/useFocus";

type Props = {
  data: (FocusStory & { category: string; source_name: string | null })[];
  date: string | null;
  dateLabel: string | null;
  listing: string;
};

export default function FocusDispatch({ data, date, dateLabel, listing }: Props) {
  const settings = useFocus();
  return (
    <ol className="home-list">
      {rankFocus(data, settings).slice(0, 4).map(({ item, match }) => (
        <li key={item.slug}>
          <Link prefetch={false} href={newsStoryHref(item.slug, listing)}>
            <div className="home-meta">
              {date && <time dateTime={date}>{dateLabel}</time>}
              <span>{item.category}</span>
              {(match || item.source_name) && <small lang="zh-CN">
                {match && <strong>关注 · {match.term}</strong>}
                {match && item.source_name && "　"}
                {item.source_name}
              </small>}
            </div>
            <h3 lang="zh-CN">{item.title}</h3>
          </Link>
        </li>
      ))}
    </ol>
  );
}
