import type { NextConfig } from "next";

// Keep old bookmarks useful without shipping the retired pages or their assets.
const retired = [
  "archive", "daily-play", "milk-family/:path*", "models", "observatory",
  "pet", "pixel-postcard", "play", "sidequests", "sound-room", "storybook",
  "time-desk", "wo",
];

const nextConfig: NextConfig = {
  async redirects() {
    return [
      ...retired.map(path => ({ source: "/" + path, destination: "/", permanent: false })),
      ...["/pqc-practice/interop", "/pqc-practice/interop.html"].map(source => ({
        source, destination: "/pqc-practice/index.html", permanent: false,
      })),
    ];
  },
};
export default nextConfig;
