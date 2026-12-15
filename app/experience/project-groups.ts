import type { Messages } from "../i18n/site-language";

type Route = keyof Messages["chrome"]["destinations"];

export const primaryRoutes = ["/news", "/research", "/knowledge", "/pqc-practice", "/about"] as const satisfies readonly Route[];
export const projectGroups = [
  { id: "read", paths: ["/news", "/news/subscribe", "/research", "/knowledge", "/topics", "/tracking", "/notebook"] },
  { id: "lab", paths: ["/research/tlcp-benchmark", "/pqc-arsenal", "/pqc-practice", "/naiwa-certificate"] },
] as const satisfies ReadonlyArray<{ id: string; paths: readonly Route[] }>;
