"use client";

import { useEffect } from "react";
import { gsap, ScrollTrigger, useExperience } from "../experience/Motion";

const pad = (n: number) => String(n).padStart(2, "0");
const toMinutes = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const fromMinutes = (v: number) => { const r = Math.round(v); return `${pad(Math.floor(r / 60) % 24)}:${pad(r % 60)}`; };

/* Client-side choreography for the homepage: hero entrance, count-up, pinned day clock, heading reveal, scroll guide. */
export default function DayChoreo() {
  const { enabled } = useExperience();
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".v4");
    if (!root) return;
    const mm = gsap.matchMedia();

    const stage = root.querySelector<HTMLElement>("[data-stage]");
    const clockContext = gsap.context(() => {
      const dial = root.querySelector<HTMLElement>(".v4-clock-display");
      const housing = root.querySelector<HTMLElement>(".v4-day-clock");
      const showTracks = matchMedia("(min-width: 900px) and (min-height: 651px)");
      const clock = root.querySelector<HTMLElement>("[data-clock]");
      const scenes = Array.from(root.querySelectorAll<HTMLElement>(".v4-scene[data-time]"));
      const stops = Array.from(root.querySelectorAll<HTMLAnchorElement>("[data-clock-stop]"));
      if (stage && dial && clock && scenes.length) {
        const times = scenes.map(scene => toMinutes(scene.dataset.time!));
        let current = -1, minute = -1;
        const syncClock = () => {
          const line = innerHeight * .55;
          const boxes = scenes.map(scene => scene.getBoundingClientRect());
          let index = 0;
          for (let i = 1; i < boxes.length && boxes[i].top <= line; i++) index = i;
          if (current !== index) {
            current = index;
            stops.forEach(link => {
              if (link.dataset.clockStop === scenes[index].id) link.setAttribute("aria-current", "location");
              else link.removeAttribute("aria-current");
            });
          }
          const local = (line - boxes[index].top) / boxes[index].height;
          if (enabled && showTracks.matches && housing) {
            const progress = (index + Math.min(1, Math.max(0, local))) / scenes.length;
            housing.style.setProperty("--disc-progress", (.12 + .76 * progress).toFixed(4));
          }
          // Hold each scheduled time while reading, then wind forward near the scene boundary.
          const t = enabled ? Math.min(1, Math.max(0, (local - .62) / .38)) : 0;
          const next = times[Math.min(index + 1, times.length - 1)];
          const value = Math.round(times[index] + (next - times[index]) * t * t * (3 - 2 * t));
          if (minute === value) return;
          minute = value;
          clock.textContent = fromMinutes(value);
          dial.style.setProperty("--hour-angle", `${value / 2}deg`);
          dial.style.setProperty("--minute-angle", `${(value % 60) * 6}deg`);
        };
        ScrollTrigger.create({ trigger: stage, start: "top bottom", end: "bottom top", onUpdate: syncClock, onRefresh: syncClock });
        syncClock();
      }
    }, root);

    mm.add("(min-width: 900px)", () => {
      if (!enabled) return;
      let removePointer: (() => void) | undefined;
      // SECTION: hero entrance
      const heroIn = root.querySelectorAll<HTMLElement>("[data-hero-in]");
      gsap.from(heroIn, { y: 26, autoAlpha: 0, duration: 1, ease: "power3.out", stagger: 0.12, delay: 0.55 });
      const naiwa = root.querySelector<HTMLElement>("[data-hero-naiwa]");
      if (naiwa) gsap.from(naiwa, { y: 60, autoAlpha: 0, duration: 1.2, ease: "power3.out", delay: 0.35 });

      // Pointer depth: Naiwa drifts a little with the cursor, a lerped quickTo.
      const hero = root.querySelector<HTMLElement>("[data-hero]");
      if (hero && naiwa && matchMedia("(hover: hover) and (pointer: fine)").matches) {
        const qx = gsap.quickTo(naiwa, "x", { duration: 0.8, ease: "power3.out" });
        const qy = gsap.quickTo(naiwa, "y", { duration: 0.8, ease: "power3.out" });
        const move = (e: PointerEvent) => {
          const b = hero.getBoundingClientRect();
          qx(((e.clientX - b.left) / b.width - 0.5) * -22);
          qy(((e.clientY - b.top) / b.height - 0.5) * -10);
        };
        hero.addEventListener("pointermove", move);
        removePointer = () => hero.removeEventListener("pointermove", move);
      }

      // SECTION: proof strip count-up
      const counters = root.querySelectorAll<HTMLElement>("[data-count]");
      counters.forEach((el, i) => {
        const to = Number(el.dataset.count);
        const state = { v: 0 };
        el.textContent = "0";
        gsap.to(state, {
          v: to, duration: 1.4 + i * 0.1, ease: "power3.out",
          onUpdate: () => { el.textContent = String(Math.round(state.v)); },
          scrollTrigger: { trigger: el, start: "top 88%", once: true },
        });
      });

      if (stage) gsap.from(".v4-scene-body > *", {
        y: 16, duration: .7, ease: "power3.out", stagger: .04,
        scrollTrigger: { trigger: stage, start: "top 65%", once: true },
      });
      return () => {
        removePointer?.();
        counters.forEach(el => { el.textContent = el.dataset.count!; });
      };
    });

    let mounted = true;
    document.fonts?.ready.then(() => { if (mounted) ScrollTrigger.refresh(); });
    return () => { mounted = false; clockContext.revert(); mm.revert(); };
  }, [enabled]);
  return null;
}
