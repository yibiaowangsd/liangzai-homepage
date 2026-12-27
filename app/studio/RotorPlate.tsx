"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { centres, leaders, projection, shaft } from "./rotor-geometry";
import type { Messages } from "../i18n/site-language";

const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const step = 360 / letters.length;
const indices = ["I", "II", "III"];
const initial = Array.from("WYB", letter => letters.indexOf(letter));
const engraving = Array.from(letters, (letter, index) =>
  <text key={letter} transform={`rotate(${(index * step).toFixed(4)})`} y="-69">{letter}</text>);

function letterAt(index: number) {
  return letters[(index % 26 + 26) % 26];
}

type Labels = Pick<Messages["home"], "rotor" | "turn" | "wheel">;

export default function RotorPlate({ labels }: { labels: Labels }) {
  // Keep whole turns so Z → A advances one notch, not 25 notches backwards.
  const [dials, setDials] = useState(initial);
  const drag = useRef<{ start: number; notches: number; pointer: number } | null>(null);
  const moved = useRef(false);

  function advance(index: number, delta: number) {
    setDials(values => values.map((n, i) => i === index ? n + delta : n));
  }

  function move(event: PointerEvent<HTMLButtonElement>, index: number) {
    const start = drag.current;
    if (!start || start.pointer !== event.pointerId) return;
    const distance = event.clientX - start.start;
    const notches = Math.round(distance / 14);
    if (notches === start.notches) return;
    moved.current = true;
    advance(index, notches - start.notches);
    start.notches = notches;
  }

  function keydown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    advance(index, event.key === "ArrowRight" ? 1 : -1);
  }

  return <figure className="rotor-figure">
    <div className="rotor-canvas" role="group" aria-label={labels.turn}>
      <div className="rotor-print" aria-hidden="true" />
      <Image unoptimized className="home-plate" src="/assets/rotors.svg?v=press" width="600" height="334"
        alt="" priority draggable={false} />
      <svg className="rotor-type" viewBox="0 0 600 334" aria-hidden="true">
        <g transform={shaft}>
          {centres.map((x, i) => <g key={x} transform={`translate(${x} 0) scale(${projection} 1)`}>
            <g className="rotor-ring" style={{ transform: `rotate(${-dials[i] * step}deg)` }}>{engraving}</g>
          </g>)}
        </g>
        {leaders.map(({end, top, bend}, i) => <g className="rotor-label" key={end} transform={`translate(${Math.min(end, bend)} ${top - 12})`}>
          <text className="rotor-number" x="13" textAnchor="middle">{indices[i]}</text>
          <rect x="30" y="-20" width="29" height="27" rx="3" />
          <text className="rotor-window" x="44.5" y="1" textAnchor="middle">{letterAt(dials[i])}</text>
        </g>)}
      </svg>
      {dials.map((position, index) =>
        <button key={index} type="button" className="rotor-control" data-letter={letterAt(position)}
          aria-label={labels.wheel.replace("{n}", indices[index]) + " · " + letterAt(position)}
          onKeyDown={event => keydown(event, index)}
          onPointerDown={e => {
            if (!e.isPrimary || e.button !== 0) return;
            moved.current = false;
            drag.current = { start: e.clientX, notches: 0, pointer: e.pointerId };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={event => move(event, index)}
          onLostPointerCapture={() => { drag.current = null; }}
          onClick={event => { if (!event.detail || !moved.current) advance(index, 1); }}
        />)}
    </div>
    <figcaption className="rotor-caption">
      <span>
        <svg aria-hidden="true" width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 10a7 7 0 1 0 2-5L2.5 7.5M2.5 3v4.5H7" />
        </svg>
        {labels.turn}
      </span>
      <Link href="/visual?chapter=rotor" prefetch={false}>{labels.rotor}</Link>
    </figcaption>
  </figure>;
}
