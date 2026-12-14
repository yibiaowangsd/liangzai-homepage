import { pages } from "./storyData.ts";

/** External links and saved bookmarks count the cover as page one. */
export function pageIndex(value?: string | string[] | null) {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) return 0;
  const page = Number(value);
  return page <= pages.length ? page - 1 : 0;
}

const key = "liangzai:storybook:page";
export function readBookmark() {
  try {
    return pageIndex(localStorage.getItem(key));
  } catch {
    return 0;
  }
}
export function saveBookmark(index: number) {
  try {
    if (index > 0 && index < pages.length - 1) localStorage.setItem(key, String(index + 1));
    else localStorage.removeItem(key);
    window.dispatchEvent(new Event(key));
  } catch {
    // Reading still works if storage is unavailable.
  }
}
export function subscribeBookmark(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(key, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(key, callback);
  };
}
