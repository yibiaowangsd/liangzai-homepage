import assert from "node:assert/strict";
import test from "node:test";
import { pageIndex, readBookmark, saveBookmark, subscribeBookmark } from "../app/storybook/reading.ts";
import { narrationTracks, pages } from "../app/storybook/storyData.ts";

test("story links are one-based, stay paired with the narration, and reject malformed input", () => {
  assert.equal(pages.length, narrationTracks.length);
  assert.equal(pages[pageIndex("4")].title, "地心深处的心跳");
  assert.match(narrationTracks[pageIndex("6")], /05-rescue/);
  assert.equal(pages[pageIndex("11")].kind, "ending");
  for (const invalid of [undefined, null, ["6", "7"], "zero", "0", "1.5", "-1", "12", "4e0", "3x"]) {
    assert.equal(pageIndex(invalid), 0);
  }
});

test("reading position survives a visit, clears on completion, and tolerates blocked storage", () => {
  const previous = Object.getOwnPropertyDescriptors(globalThis);
  const memory = new Map();
  try {
    Object.defineProperty(globalThis, "window", { configurable: true, value: new EventTarget() });
    Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
      getItem: key => memory.get(key) ?? null,
      setItem: (key, value) => memory.set(key, value),
      removeItem: key => memory.delete(key),
    } });
    let notifications = 0;
    const stop = subscribeBookmark(() => notifications++);
    saveBookmark(5);
    assert.equal(readBookmark(), 5);
    saveBookmark(pages.length - 1);
    assert.equal(readBookmark(), 0);
    stop();
    saveBookmark(3);
    assert.equal(notifications, 2);
    Object.defineProperty(globalThis, "localStorage", { configurable: true, get() { throw new Error("blocked"); } });
    assert.doesNotThrow(() => saveBookmark(7));
    assert.equal(readBookmark(), 0);
  } finally {
    for (const name of ["localStorage", "window"]) {
      if (previous[name]) Object.defineProperty(globalThis, name, previous[name]);
      else delete globalThis[name];
    }
  }
});
