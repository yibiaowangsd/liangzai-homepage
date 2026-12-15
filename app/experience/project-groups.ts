import type { Messages } from "../i18n/site-language";

type Route = keyof Messages["chrome"]["destinations"];

export const primaryRoutes = ["/news", "/research", "/tracking", "/pqc-practice", "/about"] as const satisfies readonly Route[];
export const projectGroups = [
  { id: "read", paths: ["/news", "/news/subscribe", "/research", "/topics", "/tracking"] },
  { id: "lab", paths: ["/pqc-arsenal", "/pqc-practice", "/naiwa-certificate"] },
] as const satisfies ReadonlyArray<{ id: string; paths: readonly Route[] }>;
