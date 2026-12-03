// Project each edition, dossier or article into horizontal leaves using its
// original elements. Native anchors, text selection and form state stay intact.
export function bindChapters(host, bar, signal) {
  const selector = ".article-shell, .research-body, .ab-page > div, .ar-page > div, .edition-stack > .edition";
  const back = bar.querySelector("[data-leaf-back]");
  const forward = bar.querySelector("[data-leaf-next]");
  const label = bar.querySelector("output");
  let book, leaves = [], index = 0;
  const measure = new ResizeObserver(update);
  function update() {
    if (!book || !book.clientWidth || !leaves.length) return;
    const view = book.getBoundingClientRect();
    index = leaves.reduce((closest, leaf, i) =>
      Math.abs(leaf.getBoundingClientRect().left - view.left) <
      Math.abs(leaves[closest].getBoundingClientRect().left - view.left) ? i : closest, 0);
    const leaf = leaves[index];
    book.style.setProperty("--leaf-height", Math.ceil(leaf.getBoundingClientRect().height) + "px");
    const heading = leaf.querySelector("h1,h2,h3")?.textContent.trim();
    label.textContent = (heading || (index ? "正文" : "卷首")) + " · " + (index + 1) + " / " + leaves.length;
    back.disabled = index === 0;
    forward.disabled = index === leaves.length - 1;
  }
  function turn(direction) {
    const leaf = leaves[index + direction];
    if (!leaf) return;
    book.scrollLeft += leaf.getBoundingClientRect().left - book.getBoundingClientRect().left;
    update();
  }
  function release() {
    measure.disconnect();
    if (!book) return;
    book.removeEventListener("scroll", update);
    book.removeAttribute("data-play-leaves");
    book.style.removeProperty("--leaf-height");
    book = null;
  }
  function discover() {
    const next = host.querySelector(selector);
    const children = next ? [...next.children].filter(node => !node.matches("script,style,template,[hidden]")) : [];
    if (next === book && children.length === leaves.length && children.every((node, i) => node === leaves[i])) return;
    release();
    bar.hidden = children.length < 2;
    if (bar.hidden) return;
    book = next;
    leaves = children;
    book.setAttribute("data-play-leaves", "");
    book.addEventListener("scroll", update, { passive: true });
    for (const leaf of leaves) measure.observe(leaf);
    update();
    const target = document.getElementById(location.hash.slice(1));
    const selected = target && leaves.find(leaf => leaf === target || leaf.contains(target));
    if (selected) book.scrollLeft += selected.getBoundingClientRect().left - book.getBoundingClientRect().left;
  }
  back.addEventListener("click", () => turn(-1), { signal });
  forward.addEventListener("click", () => turn(1), { signal });
  const observer = new MutationObserver(discover);
  observer.observe(host, { childList: true, subtree: true });
  signal.addEventListener("abort", () => { observer.disconnect(); release(); }, { once: true });
  discover();
}
