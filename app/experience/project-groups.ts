import type { Messages } from "../i18n/site-language";

type Route = keyof Messages["chrome"]["destinations"];

export const primaryRoutes = ["/research", "/pqc-practice", "/knowledge", "/news", "/about"] as const satisfies readonly Route[];
export const projectGroups = [
  { id: "read", paths: ["/research", "/knowledge", "/tracking", "/topics", "/news", "/news/subscribe", "/notebook"] },
  { id: "lab", paths: ["/pqc-practice", "/pqc-arsenal", "/naiwa-certificate", "/research/tlcp-benchmark"] },
] as const satisfies ReadonlyArray<{ id: string; paths: readonly Route[] }>;
