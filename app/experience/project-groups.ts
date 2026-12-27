import type { Messages } from "../i18n/site-language";

type Route = keyof Messages["chrome"]["destinations"];

export const primaryRoutes = ["/research", "/visual", "/pqc-practice", "/knowledge", "/news"] as const satisfies readonly Route[];
export const projectGroups = [
  { id: "read", paths: ["/research", "/knowledge", "/tracking/algorithms", "/topics", "/news", "/news/subscribe", "/notebook"] },
  { id: "lab", paths: ["/visual", "/pqc-practice", "/pqc-arsenal", "/naiwa-certificate", "/research/tlcp-benchmark"] },
] as const satisfies ReadonlyArray<{ id: string; paths: readonly Route[] }>;
