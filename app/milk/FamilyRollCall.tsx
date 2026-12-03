"use client";

import Link from "next/link";
import { useRef, useState, type CSSProperties } from "react";
import { useExperience } from "../experience/Motion";
import type { Messages } from "../i18n/site-language";
import { familyMemberPath, familyMembers } from "./family-members";
import { useFamilyMarquee } from "./useFamilyMarquee";

export default function FamilyRollCall({ copy }: { copy: Messages["home"]["rollcall"] }) {
  const { enabled } = useExperience();
  const [showAll, setShowAll] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const loop = enabled && !showAll;
  useFamilyMarquee(viewport, list, loop);

  const renderList = (repeat = false) => (
    <ul className="mk-roster" ref={repeat ? undefined : list} role={repeat ? undefined : "list"} aria-hidden={repeat || undefined}>
      {familyMembers.map(({ id, name, image, width, height }) => (
        <li key={id} data-member={id} style={{ "--pixel-portrait": `url(/assets/home-pixels/${id}.png)` } as CSSProperties}>
          <Link className="mk-roster-card" href={familyMemberPath(id)} prefetch={false} draggable={false} tabIndex={repeat ? -1 : undefined}>
            <img src={image} width={width} height={height} alt="" loading="lazy" decoding="async" draggable={false} />
            <span className="mk-roster-name" lang="zh-CN">{name}<i aria-hidden="true">→</i></span>
          </Link>
        </li>
      ))}
    </ul>
  );

  return (
    <section id="milk-family" className="mk-rollcall" aria-labelledby="milk-family-title" data-loop={loop}>
      <header className="mk-rollcall-head">
        <h2 id="milk-family-title" className="milk-display">{copy.title}</h2>
        {enabled && <div className="mk-rollcall-controls">
          {loop && <p>{copy.drag}</p>}
          <button type="button" className="mk-rollcall-toggle" aria-controls="milk-family-roster" onClick={() => setShowAll(value => !value)}>
            {showAll ? copy.resume : copy.viewAll}
          </button>
        </div>}
      </header>
      <div id="milk-family-roster" className="mk-roster-viewport" ref={viewport}>
        <div className="mk-roster-track">
          {loop && renderList(true)}
          {renderList()}
          {loop && renderList(true)}
        </div>
      </div>
    </section>
  );
}
