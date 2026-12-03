import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import sharp from "sharp";
import { familyMembers } from "../app/milk/family-members";

// Downsample once during dev startup/build. The browser only requests the small
// indexed-colour sprites when the visitor chooses the pixel skin.
export async function prepareHomePixels() {
  const assets = resolve("public/assets");
  const output = resolve(assets, "home-pixels");
  const sprites = [
    ...familyMembers.map(member => ({ name: member.id, source: member.image.split("?")[0], width: 64 })),
    { name: "sit", source: "/assets/naiwa/sit.webp", width: 80 },
    { name: "liangzai", source: "/assets/characters-v2/arsenal-liangzai-clean.webp", width: 80 },
    { name: "cover", source: "/assets/book-v2/00-cover.webp", width: 176 },
    { name: "listen", source: "/assets/naiwa/book.webp", width: 48 },
    { name: "sleep", source: "/assets/naiwa/sleep.webp", width: 88 },
  ];
  await mkdir(output, { recursive: true });
  await Promise.all(sprites.map(({ name, source, width }) =>
    sharp(resolve("public", "." + source)).resize({ width }).png({ palette: true, colours: 32, dither: 0 }).toFile(resolve(output, name + ".png"))
  ));
}
