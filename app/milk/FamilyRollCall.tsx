"use client";

import { useEffect, useRef, useState } from "react";
import { useExperience } from "../experience/Motion";
import type { Messages } from "../i18n/site-language";

const portraits = [
  ["nai-ying", "奶瀛"],
  ["nai-ke", "奶轲"],
  ["nai-shi", "奶诗"],
  ["nai-lin", "奶琳"],
  ["nai-bo", "奶博"],
  ["nai-jing", "奶静"],
  ["nai-biao", "奶彪"],
  ["nai-feng", "奶峰", 586],
  ["nai-ning", "奶宁"],
  ["nai-chen", "奶晨", 549, "?v=garden"],
] as const;

export default function FamilyRollCall({ copy }: { copy: Messages["home"]["rollcall"] }) {
  const { enabled } = useExperience();
  const [showAll, setShowAll] = useState(false);
  const [visible, setVisible] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  const loop = enabled && !showAll;

  useEffect(() => {
    if (!viewport.current || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(viewport.current);
    return () => observer.disconnect();
  }, []);

  const cards = [
    <li key="naiwa" data-member="naiwa">
      <img src="/assets/naiwa/stand.webp" width="760" height="1140" alt="" loading="lazy" decoding="async" />
      <span lang="zh-CN">奶蛙</span>
    </li>,
    ...portraits.map(([id, name, height = 550, version = ""]) => (
      <li key={id} data-member={id}>
        <img src={`/assets/milk-family/${id}.webp${version}`} width="440" height={height} alt="" loading="lazy" decoding="async" />
        <span lang="zh-CN">{name}</span>
      </li>
    )),
  ];

  return (
    <section id="milk-family" className="mk-rollcall" aria-labelledby="milk-family-title" data-loop={loop} data-visible={visible}>
      <header className="mk-rollcall-head">
        <h2 id="milk-family-title" className="milk-display">{copy.title}</h2>
        {enabled && <button type="button" className="mk-rollcall-toggle" aria-controls="milk-family-roster" onClick={() => setShowAll(value => !value)}>
          {showAll ? copy.resume : copy.viewAll}
        </button>}
      </header>
      <div id="milk-family-roster" className="mk-roster-viewport" ref={viewport}>
        <div className="mk-roster-track">
          <ul className="mk-roster" role="list">{cards}</ul>
          {loop && <ul className="mk-roster" aria-hidden="true">{cards}</ul>}
        </div>
      </div>
    </section>
  );
}
