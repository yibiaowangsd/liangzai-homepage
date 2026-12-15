"use client";

import { useSyncExternalStore } from "react";
import { readFocus, type FocusSettings } from "./focus";

const storageKey = "wangyibiao.news.focus.v1";
const changed = "news-focus-change";
let temporary: string | undefined;

function subscribe(update: () => void) {
  window.addEventListener("storage", update);
  window.addEventListener(changed, update);
  return () => {
    window.removeEventListener("storage", update);
    window.removeEventListener(changed, update);
  };
}

function snapshot() {
  if (temporary !== undefined) return temporary;
  try { return localStorage.getItem(storageKey); } catch { return null; }
}

export function saveFocus(value: FocusSettings) {
  const next = JSON.stringify(value);
  try {
    if (value.directions.length || value.keyword) localStorage.setItem(storageKey, next);
    else localStorage.removeItem(storageKey);
    temporary = undefined;
  } catch {
    temporary = next;
  }
  window.dispatchEvent(new Event(changed));
  return temporary === undefined;
}

export function useFocus() {
  const value = useSyncExternalStore(subscribe, snapshot, () => null);
  return readFocus(value);
}
