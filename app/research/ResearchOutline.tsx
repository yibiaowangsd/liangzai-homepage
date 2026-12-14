"use client";

import { useEffect, useRef } from "react";

export default function ResearchOutline({ items }: { items: { id: string; title: string }[] }) {
  const outline = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const panel = outline.current;
    if (!panel) return;
    const wide = window.matchMedia("(min-width: 901px)");
    function syncLayout() {
      if (outline.current) outline.current.open = wide.matches;
    }
    syncLayout();
    wide.addEventListener("change", syncLayout);
    return () => wide.removeEventListener("change", syncLayout);
  }, []);

  return <nav className="research-toc" aria-label="本篇目录">
    <details ref={outline} onKeyDown={event => {
      if (event.key === "Escape" && event.currentTarget.open) {
        event.currentTarget.open = false;
        event.currentTarget.querySelector("summary")?.focus();
      }
    }}>
      <summary>本篇目录</summary>
      <div>{items.map(item => <a key={item.id} href={"#" + item.id} onClick={() => {
        if (outline.current && window.matchMedia("(max-width: 900px)").matches) outline.current.open = false;
      }}>{item.title}</a>)}</div>
    </details>
  </nav>;
}
