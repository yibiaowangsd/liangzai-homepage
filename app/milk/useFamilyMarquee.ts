"use client";

import { useEffect, type RefObject } from "react";

const CYCLE_MS = 52_000;
const RESUME_DELAY_MS = 1_500;
const DRAG_THRESHOLD = 6;

export function useFamilyMarquee(
  viewportRef: RefObject<HTMLDivElement | null>,
  listRef: RefObject<HTMLUListElement | null>,
  enabled: boolean,
) {
  useEffect(() => {
    const viewport = viewportRef.current;
    const list = listRef.current;
    if (!enabled || !viewport || !list) return;

    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    let width = 0;
    let visible = false;
    let hovered = matchMedia("(hover: hover)").matches && viewport.matches(":hover");
    let focused = viewport.querySelector(":focus-visible") !== null;
    let gesture: { id: number; x: number; left: number; mouse: boolean; moved: boolean } | null = null;
    let suppressClick = false;
    let frame = 0;
    let resumeTimer = 0;
    let resumeAt = 0;
    let previousTime = 0;
    let remainder = 0;

    // The identical lists on both sides let a wrap keep the same cards in view.
    const wrap = (left: number) => width + ((left % width) + width) % width;

    const advance = (now: number) => {
      if (previousTime) remainder += Math.min(now - previousTime, 50) * width / CYCLE_MS;
      previousTime = now;
      const pixels = Math.floor(remainder);
      if (pixels) {
        remainder -= pixels;
        viewport.scrollLeft = wrap(viewport.scrollLeft + pixels);
      }
      frame = requestAnimationFrame(advance);
    };

    const sync = () => {
      cancelAnimationFrame(frame);
      clearTimeout(resumeTimer);
      previousTime = 0;
      if (!width || !visible || hovered || focused || gesture || document.hidden) return;
      const delay = resumeAt - performance.now();
      if (delay > 0) resumeTimer = window.setTimeout(sync, delay);
      else frame = requestAnimationFrame(advance);
    };

    const measure = () => {
      const nextWidth = list.getBoundingClientRect().width;
      if (!nextWidth || nextWidth === width) return;
      const phase = width ? (wrap(viewport.scrollLeft) - width) / width : 0;
      width = nextWidth;
      viewport.scrollLeft = width * (1 + phase);
      sync();
    };

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    const sizes = new ResizeObserver(measure);
    measure();
    observer.observe(viewport);
    sizes.observe(list);

    viewport.addEventListener("pointerenter", event => {
      if (event.pointerType === "touch") return;
      hovered = true;
      sync();
    }, options);
    viewport.addEventListener("pointerleave", event => {
      if (event.pointerType === "touch") return;
      hovered = false;
      sync();
    }, options);
    viewport.addEventListener("pointerdown", event => {
      if (!event.isPrimary || event.button !== 0) return;
      suppressClick = false;
      gesture = { id: event.pointerId, x: event.clientX, left: viewport.scrollLeft, mouse: event.pointerType !== "touch", moved: false };
      sync();
    }, options);
    viewport.addEventListener("pointermove", event => {
      if (!width || !gesture?.mouse || gesture.id !== event.pointerId) return;
      const delta = event.clientX - gesture.x;
      if (!gesture.moved) {
        if (Math.abs(delta) < DRAG_THRESHOLD) return;
        gesture.moved = true;
        suppressClick = true;
        focused = false;
        viewport.dataset.dragging = "true";
        viewport.setPointerCapture(event.pointerId);
      }
      event.preventDefault();
      viewport.scrollLeft = wrap(gesture.left - delta);
    }, options);
    const endGesture = (event: PointerEvent) => {
      if (gesture?.id !== event.pointerId) return;
      resumeAt = performance.now() + RESUME_DELAY_MS;
      gesture = null;
      delete viewport.dataset.dragging;
      sync();
    };
    window.addEventListener("pointerup", endGesture, options);
    window.addEventListener("pointercancel", endGesture, options);
    viewport.addEventListener("lostpointercapture", endGesture, options);
    viewport.addEventListener("click", event => {
      if (!suppressClick || event.detail === 0) return;
      suppressClick = false;
      event.preventDefault();
      event.stopPropagation();
    }, { ...options, capture: true });
    viewport.addEventListener("focusin", event => {
      focused = event.target instanceof Element && event.target.matches(":focus-visible");
      sync();
    }, options);
    viewport.addEventListener("focusout", () => {
      focused = false;
      sync();
    }, options);
    viewport.addEventListener("wheel", event => {
      if (!event.deltaX && !event.shiftKey) return;
      resumeAt = performance.now() + RESUME_DELAY_MS;
      sync();
    }, { ...options, passive: true });
    document.addEventListener("visibilitychange", sync, options);

    return () => {
      listeners.abort();
      observer.disconnect();
      sizes.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(resumeTimer);
      delete viewport.dataset.dragging;
    };
  }, [viewportRef, listRef, enabled]);
}
