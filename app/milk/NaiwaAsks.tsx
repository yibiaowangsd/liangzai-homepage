"use client";

import Link from "next/link";
import { useState } from "react";
import type { Messages } from "../i18n/site-language";

/** Naiwa (奶蛙) keeps the questions; every one is answered somewhere on the site. */
const questions = [
  { id: "news", image: "/assets/naiwa/sit.webp", href: "/news" },
  { id: "algorithms", image: "/assets/naiwa/peek.webp", href: "/pqc-arsenal" },
  { id: "lab", image: "/assets/naiwa/key.webp", href: "/pqc-practice" },
  { id: "story", image: "/assets/naiwa/book.webp", href: "/storybook" },
  { id: "about", image: "/assets/naiwa/wave.webp", href: "/about" },
] as const;

export default function NaiwaAsks({ copy }: { copy: Messages["home"]["naiwa"] }) {
  const [index, setIndex] = useState(0);
  const [bounce, setBounce] = useState(0);
  const current = questions[index];
  const [ask, answer] = copy.questions[current.id];
  const Answer = current.href === "/pqc-practice" ? "a" : Link;
  return (
    <div className="mk-naiwa">
      <div className="mk-bubble" aria-live="polite" aria-atomic="true">
        <p>{ask}</p>
        <Answer href={current.href}>{answer}</Answer>
      </div>
      <button type="button" className="mk-naiwa-figure" data-bounce={bounce % 2 ? "a" : "b"}
        aria-label={copy.action}
        onClick={() => { setIndex((index + 1) % questions.length); setBounce(bounce + 1); }}>
        <img src={current.image} width="820" height="1230" alt={index === 0 ? copy.alt : ""} fetchPriority="high" />
      </button>
      <p className="mk-naiwa-hint" aria-hidden="true">{copy.hint}</p>
    </div>
  );
}
