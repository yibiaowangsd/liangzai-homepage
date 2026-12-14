import type { Messages } from "../i18n/site-language";

type Route = keyof Messages["chrome"]["destinations"];

// A single order for the home index and the keyboard directory. The personal
// links (home and author) stay outside the work collections.
export const projectGroups = [
  { id: "read", pose: "read", paths: ["/news", "/tracking", "/research", "/topics"] },
  { id: "lab", pose: "key", paths: ["/pqc-practice", "/pqc-arsenal", "/naiwa-certificate"] },
  { id: "tools", pose: "album-clean", paths: ["/sound-room", "/time-desk", "/wo", "/sidequests"] },
  { id: "play", pose: "wave", paths: ["/daily-play", "/pixel-postcard", "/pet", "/play"] },
  { id: "story", pose: "book", paths: ["/storybook", "/models", "/archive"] },
] as const satisfies ReadonlyArray<{ id: string; pose: string; paths: readonly Route[] }>;
