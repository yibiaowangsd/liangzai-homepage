"use client";

import { useEffect, useRef, type ReactNode } from "react";

type Props = { title: ReactNode; children: ReactNode; className?: string };

// Side columns become disclosures above the article or table on narrow screens.
export default function TrackingContents({ title, children, className = "tracking-contents" }: Props) {
  const panel = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const narrow = window.matchMedia("(max-width: 760px)");
    function fit() {
      if (panel.current) panel.current.open = !narrow.matches;
    }
    fit();
    narrow.addEventListener("change", fit);
    return () => narrow.removeEventListener("change", fit);
  }, []);
  return <details className={className} ref={panel}>
    <summary>{title}</summary>
    {children}
  </details>;
}
