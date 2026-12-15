export const statuses = ["待验证", "待修订", "已验证", "灵感"] as const;
export type Status = typeof statuses[number];
export type Note = {
  id: string;
  updated: string;
  title: string;
  status: Status;
  evidence: string;
  next: string;
  href: string;
};
export const blank = { title: "", status: statuses[0] as Status, evidence: "", next: "", href: "" };
export const limits = { title: 500, evidence: 10000, next: 2000, href: 2048 };
export function newId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), value => value.toString(16).padStart(2, "0")).join("");
}
export const maxBytes = 4 * 1024 * 1024;

function internalLink(value: string) {
  if (!value) return true;
  if (!/^\/(?:research|news|knowledge|topics|tracking|pqc-arsenal|pqc-practice|naiwa-certificate)(?:[/?#]|$)/.test(value)
    || /[\s\\<>]/.test(value)) return false;
  try {
    const url = new URL(value, "https://wangyibiao.com");
    return url.pathname === value.split(/[?#]/, 1)[0];
  } catch { return false; }
}

function validNote(note: Note) {
  return note && typeof note.id === "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(note.id)
    && typeof note.updated === "string" && Number.isFinite(Date.parse(note.updated))
    && new Date(note.updated).toISOString() === note.updated
    && statuses.includes(note.status)
    && (Object.keys(limits) as (keyof typeof limits)[]).every(key =>
      typeof note[key] === "string" && note[key].length <= limits[key])
    && note.title.trim() && !/[\r\n]/.test(note.title) && internalLink(note.href);
}

export function parseNotes(raw: string): Note[] {
  const data = JSON.parse(raw);
  if (data?.format !== "wyb-notebook-v1" || !Array.isArray(data.notes)) throw Error("备份格式不符");
  const ids = new Set<string>();
  return data.notes.map((note: Note) => {
    if (!validNote(note) || ids.has(note.id)) throw Error("记录无效");
    const { id, title, status, updated, evidence, next, href } = note;
    ids.add(id);
    return { id, title, status, updated, evidence, next, href };
  });
}

export function serialize(notes: Note[]) {
  const data = JSON.stringify({ format: "wyb-notebook-v1", notes });
  if (new Blob([data]).size > maxBytes) throw Error("超出容量");
  return data;
}

// A restore adds missing entries only. An older backup must never overwrite edits.
export function mergeNotes(current: Note[], backup: Note[]) {
  const ids = new Set(current.map(note => note.id));
  return [...current, ...backup.filter(note => !ids.has(note.id))];
}

export function asMarkdown(notes: Note[]) {
  const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/[\\`*_{}\[\]()#+.!~|-]/g, "\\$&");
  const rows = notes.map(note => [
    "## " + escape(note.title),
    note.status + " · " + note.updated.slice(0, 10) + " UTC",
    note.href && "[原文](<https://wangyibiao.com" + note.href + ">)",
    note.evidence && "### 判断与证据\n\n" + escape(note.evidence),
    note.next && "### 下一步\n\n" + escape(note.next),
  ].filter(Boolean).join("\n\n"));
  return "# 研究手记\n\n" + rows.join("\n\n---\n\n") + "\n";
}
