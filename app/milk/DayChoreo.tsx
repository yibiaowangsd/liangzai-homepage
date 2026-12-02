"use client";

import { useEffect } from "react";
import { gsap, ScrollTrigger, useExperience } from "../experience/Motion";

const pad = (n: number) => String(n).padStart(2, "0");
const toMinutes = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const fromMinutes = (v: number) => { const r = Math.round(v); return `${pad(Math.floor(r / 60) % 24)}:${pad(r % 60)}`; };

/* Client-side choreography for the homepage: hero entrance, count-up, pinned day clock, scene tones, heading reveal, scroll guide. */
export default function DayChoreo() {
  const { enabled } = useExperience();
  useEffect(() => {
    if (!enabled) return;
    const root = document.querySelector<HTMLElement>(".v4");
    if (!root) return;
    const mm = gsap.matchMedia();
    const undo: (() => void)[] = [];

    mm.add("(min-width: 900px)", () => {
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
        undo.push(() => hero.removeEventListener("pointermove", move));
      }

      // SECTION: proof strip count-up
      root.querySelectorAll<HTMLElement>("[data-count]").forEach((el, i) => {
        const to = Number(el.dataset.count);
        const state = { v: 0 };
        el.textContent = "0";
        gsap.to(state, {
          v: to, duration: 1.4 + i * 0.1, ease: "power3.out",
          onUpdate: () => { el.textContent = String(Math.round(state.v)); },
          scrollTrigger: { trigger: el, start: "top 88%", once: true },
        });
      });

      // SECTION: pinned clock + scene tones
      const stage = root.querySelector<HTMLElement>("[data-stage]");
      const clock = root.querySelector<HTMLElement>("[data-clock]");
      const scenes = Array.from(root.querySelectorAll<HTMLElement>("[data-scene]"));
      if (stage && clock && scenes.length) {
        const times = scenes.map(s => toMinutes(s.dataset.time ?? "08:10"));
        const tones = ["#0b1436", "#1a2fa6", "#2443d6", "#0b1436"];
        scenes.forEach((scene, i) => {
          ScrollTrigger.create({
            trigger: scene, start: "top 55%", end: i === scenes.length - 1 ? "bottom top" : "bottom 55%",
            onToggle: self => { if (self.isActive) { scenes.forEach((s, k) => s.classList.toggle("is-on", k === i)); stage.dataset.scene = String(i); } },
          });
          gsap.to(stage, { backgroundColor: tones[i % tones.length], ease: "none", scrollTrigger: { trigger: scene, start: "top 70%", end: "top 30%", scrub: true } });
        });

        // One trigger owns the clock: it holds the scene's time while that scene is read, then runs to the next time at the scene's end.
        const ease = (a: number, b: number, v: number) => { const x = Math.min(1, Math.max(0, (v - a) / (b - a))); return x * x * (3 - 2 * x); };
        const tickClock = () => {
          const line = innerHeight * 0.55;
          let idx = 0;
          scenes.forEach((s, k) => { if (s.getBoundingClientRect().top <= line) idx = k; });
          const box = scenes[idx].getBoundingClientRect();
          const next = Math.min(idx + 1, scenes.length - 1);
          const local = (line - box.top) / box.height;
          const v = times[idx] + (next === idx ? 0 : (times[next] - times[idx]) * ease(0.62, 1, local));
          clock.textContent = fromMinutes(v);
        };
        const clockTrigger = ScrollTrigger.create({ trigger: stage, start: "top bottom", end: "bottom top", onUpdate: tickClock, onRefresh: tickClock });
        tickClock();
        undo.push(() => clockTrigger.kill());
        gsap.from(".v4-scene-body > *", { y: 28, autoAlpha: 0, duration: 0.9, ease: "power3.out", stagger: 0.08, scrollTrigger: { trigger: stage, start: "top 65%", once: true } });

        // SECTION: scroll guide (tick rail on the right edge)
        const rail = document.createElement("nav");
        rail.className = "v4-rail";
        rail.setAttribute("aria-label", "一天的进度");
        rail.innerHTML = scenes.map((s, i) => `<a href="#${s.id}" data-rail="${i}"><b>${s.dataset.time}</b><i></i></a>`).join("");
        document.body.appendChild(rail);
        const railTrigger = ScrollTrigger.create({
          trigger: stage, start: "top 60%", end: "bottom 75%",
          onToggle: self => rail.classList.toggle("is-visible", self.isActive),
          onUpdate: self => rail.style.setProperty("--p", String(self.progress)),
        });
        const syncRail = () => rail.querySelectorAll("a").forEach((a, k) => a.classList.toggle("is-on", scenes[k].classList.contains("is-on")));
        const observer = new MutationObserver(syncRail);
        scenes.forEach(s => observer.observe(s, { attributes: true, attributeFilter: ["class"] }));
        undo.push(() => { observer.disconnect(); railTrigger.kill(); rail.remove(); });
      }
    });

    const refresh = () => ScrollTrigger.refresh();
    document.fonts?.ready.then(refresh);
    return () => { undo.forEach(fn => fn()); mm.revert(); };
  }, [enabled]);
  return null;
}
