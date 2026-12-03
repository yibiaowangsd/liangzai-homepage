import { mkdir, readdir, writeFile } from "node:fs/promises";
import { basename, resolve } from "node:path";
import sharp from "sharp";
import { familyMembers } from "../app/milk/family-members";

type Sprite = { name: string; source: string; width: number };

// The home roll call also uses these stable sprite names. Keep the originals
// available to certificate exports, the 3D viewer and non-pixel layouts.
export async function prepareHomePixels() {
  const output = resolve("public/assets/home-pixels");
  const sprites: Sprite[] = [
    ...familyMembers.map(member => ({ name: member.id, source: member.image.split("?")[0], width: 96 })),
    { name: "sit", source: "/assets/naiwa/sit.webp", width: 80 },
    { name: "liangzai", source: "/assets/characters-v2/arsenal-liangzai-clean.webp", width: 96 },
    { name: "cover", source: "/assets/book-v2/00-cover.webp", width: 256 },
    { name: "listen", source: "/assets/naiwa/book.webp", width: 80 },
    { name: "sleep", source: "/assets/naiwa/sleep.webp", width: 96 },
  ];
  const known = new Set(sprites.map(sprite => sprite.source));
  const artwork = { naiwa: 96, "naiwa-post": 144, "characters-v2": 192, "book-v2": 288, "book-v3": 288, pqc: 192 };
  for (const [directory, width] of Object.entries(artwork)) {
    const files = await readdir(resolve("public/assets", directory));
    for (const file of files.sort()) {
      const source = `/assets/${directory}/${file}`;
      if (!file.endsWith(".webp") || known.has(source)) continue;
      sprites.push({ name: directory + "-" + basename(file, ".webp"), source, width });
    }
  }
  await mkdir(output, { recursive: true });
  const rules = await Promise.all(sprites.map(async ({ name, source, width }) => {
    const target = name + ".png";
    await sharp(resolve("public", "." + source)).resize({ width, withoutEnlargement: true })
      .png({ palette: true, colours: 32, dither: 0 }).toFile(resolve(output, target));
    return `html[data-pixel="on"] body img:is([src="${source}"],[src^="${source}?"]) { content: url("/assets/home-pixels/${target}"); image-rendering: pixelated; }\n`;
  }));
  await writeFile(resolve(output, "sprites.css"), rules.join(""));
}
