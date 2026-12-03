// An SVG loaded into an image cannot fetch its own subresources. Embed each
// character portrait before rasterizing the same document the visitor sees.
async function embedPortrait(element: SVGImageElement, signal: AbortSignal) {
  const response = await fetch(element.href.baseVal, { signal });
  if (!response.ok) throw new Error("Portrait unavailable");
  const blob = await response.blob();
  const url = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
  element.setAttribute("href", url);
}

export async function certificatePng(paper: SVGSVGElement, signal: AbortSignal): Promise<Blob> {
  const copy = paper.cloneNode(true) as SVGSVGElement;
  await Promise.all(Array.from(copy.querySelectorAll("image"), element => embedPortrait(element, signal)));
  signal.throwIfAborted();
  copy.setAttribute("width", "2160");
  copy.setAttribute("height", "1420");
  const svg = new Blob([new XMLSerializer().serializeToString(copy)], { type: "image/svg+xml;charset=utf-8" });
  const source = URL.createObjectURL(svg);
  try {
    const image = new Image();
    image.src = source;
    await image.decode();
    signal.throwIfAborted();
    const canvas = document.createElement("canvas");
    canvas.width = 2160;
    canvas.height = 1420;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable");
    context.drawImage(image, 0, 0);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("PNG unavailable")), "image/png");
    });
  } finally {
    URL.revokeObjectURL(source);
  }
}
