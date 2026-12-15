"use client";

import { useSyncExternalStore } from "react";
import { parseNotes, serialize, type Note } from "./model";

const key = "wyb.research-notebook.v1";
const changed = "wyb-notebook-changed";

type Snapshot = { notes: Note[]; error: string };
const initial: Snapshot = { notes: [], error: "" };
const unavailable: Snapshot = { notes: [], error: "无法读取本机手记。请检查浏览器存储权限。" };
const broken: Snapshot = { notes: [], error: "本机数据格式异常。为保护原始记录，已暂停写入。" };
let cached: string | null | undefined;
let current = initial;

function read(): Snapshot {
  let raw;
  try { raw = localStorage.getItem(key); } catch { return unavailable; }
  if (raw === cached) return current;
  cached = raw;
  try { current = raw === null ? initial : { notes: parseNotes(raw), error: "" }; }
  catch { current = broken; }
  return current;
}

function subscribe(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener(changed, notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(changed, notify);
  };
}

export function useNotes() {
  return useSyncExternalStore(subscribe, read, () => initial);
}

export function changeNotes(transform: (notes: Note[]) => Note[]) {
  const { notes, error } = read();
  if (error) return error;
  const next = transform(notes);
  try {
    const data = serialize(next);
    parseNotes(data);
    localStorage.setItem(key, data);
  } catch {
    return "保存失败。请检查存储权限、剩余空间与手记内容。";
  }
  window.dispatchEvent(new Event(changed));
  return "";
}
