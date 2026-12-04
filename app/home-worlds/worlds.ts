export const homeWorlds = [
  { id: "original", href: "/" },
  { id: "town", href: "/?world=town" },
  { id: "paper", href: "/?world=paper" },
  { id: "radio", href: "/?world=radio" },
  { id: "origami", href: "/?world=origami" },
] as const;

export type HomeWorld = (typeof homeWorlds)[number]["id"];

export function resolveHomeWorld(value: unknown): HomeWorld {
  return homeWorlds.find(({ id }) => value === id)?.id ?? "original";
}
