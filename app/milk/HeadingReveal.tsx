"use client";

import { useEffect } from "react";
import { gsap, ScrollTrigger, useExperience } from "../experience/Motion";

/** Masked word-by-word rise for the chapter headings; each plays once as it enters. */
export default function HeadingReveal() {
  const { enabled } = useExperience();
  useEffect(() => {
    if (!enabled) return;
    const heads = Array.from(document.querySelectorAll<HTMLElement>(".v3-head h2"));
    const originals = heads.map(head => head.innerHTML);
    const triggers: ScrollTrigger[] = [];
    const tweens: gsap.core.Tween[] = [];
    heads.forEach(head => {
      const label = head.textContent ?? "";
      const walk = (node: Node) => {
        Array.from(node.childNodes).forEach(child => {
          if (child.nodeType === Node.TEXT_NODE) {
            const fragment = document.createDocumentFragment();
            (child.textContent ?? "").split(/(\s+)/).forEach(part => {
              if (!part) return;
              if (!part.trim()) { fragment.appendChild(document.createTextNode(part)); return; }
              const mask = document.createElement("span");
              const word = document.createElement("span");
              mask.className = "v3-word-mask";
              word.className = "v3-word";
              word.textContent = part;
              mask.appendChild(word);
              fragment.appendChild(mask);
            });
            child.replaceWith(fragment);
          } else if (child.nodeName !== "BR") walk(child);
        });
      };
      walk(head);
      head.setAttribute("aria-label", label);
      const words = head.querySelectorAll(".v3-word");
      const tween = gsap.fromTo(words, { yPercent: 110 }, {
        yPercent: 0, duration: .8, ease: "power3.out", stagger: .045,
        scrollTrigger: { trigger: head, start: "top 85%", once: true },
      });
      tweens.push(tween);
      if (tween.scrollTrigger) triggers.push(tween.scrollTrigger);
    });
    return () => {
      triggers.forEach(trigger => trigger.kill());
      tweens.forEach(tween => tween.kill());
      heads.forEach((head, i) => { head.innerHTML = originals[i]; head.removeAttribute("aria-label"); });
    };
  }, [enabled]);
  return null;
}
