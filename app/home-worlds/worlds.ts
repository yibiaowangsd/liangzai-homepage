export const homeWorlds = [
  { id: "original", name: "原版", english: "Original", mark: "◷", href: "/" },
  { id: "town", name: "奶家小镇", english: "Milk Town", mark: "⌂", href: "/?world=town" },
  { id: "paper", name: "晨间小报", english: "Morning Gazette", mark: "▤", href: "/?world=paper" },
  { id: "radio", name: "奶家电台", english: "Milk FM", mark: "◉", href: "/?world=radio" },
] as const;

export type HomeWorld = (typeof homeWorlds)[number]["id"];

export function resolveHomeWorld(value: unknown): HomeWorld {
  return homeWorlds.find(({ id }) => value === id)?.id ?? "original";
}
