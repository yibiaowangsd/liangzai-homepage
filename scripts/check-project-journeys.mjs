import assert from "node:assert/strict";
import sharp from "sharp";

// Client-side regression tests against the production worker and the same
// offline news fixtures as the responsive checks. No writes to the live site.
export async function checkProjectJourneys(page, base, output, name) {
  const open = path => page.goto(base + path, { waitUntil: "networkidle" });
  const button = name => page.getByRole("button", { name, exact: true });
  page.setDefaultTimeout(10000);
  await page.setViewportSize({ width: 390, height: 844 });
  await open("/");
  const projects = page.locator("#projects li a");
  assert.equal(new Set(await projects.evaluateAll(nodes => nodes.map(node => node.pathname))).size, 18);
  await page.locator(".v4-cue").click();
  assert.equal(new URL(page.url()).hash, "#projects");
  await page.locator(".jump-trigger").click();
  assert.equal(await page.locator(".jump-collection a").count(), 20);
  await page.locator(".jump-dialog").screenshot({path: `${output}/${name}-directory.png`});
  await page.locator("#jump-query").fill("明信片");
  await page.locator("#jump-query").dispatchEvent("keydown", { key: "Enter", isComposing: true });
  await page.locator('.jump-results a[href="/pixel-postcard"]').waitFor();
  await page.keyboard.press("Escape");
  await page.locator(".jump-dialog").waitFor({state: "hidden"});
  assert.notEqual(await page.evaluate(() => document.body.style.overflow), "hidden");
  await page.locator(".mk-naiwa-figure").click();
  await page.locator('.mk-bubble a[href="/pqc-arsenal"]').waitFor();
  console.log(name, "project map, keyboard directory and character questions passed");

  for (const [label, family, variant] of [
    ["ML-DSA-65", "mldsa", "65"], ["SLH-DSA-SHA2-128s", "slhdsa", "128s"], ["ML-KEM-768", "mlkem", "768"],
  ]) {
    await open("/");
    await page.getByRole("link", { name: label, exact: true }).click();
    await page.waitForFunction(family => document.querySelector("#family")?.value === family, family);
    assert.equal(await page.locator("#variant").inputValue(), variant);
    if (family === "slhdsa") assert.equal(await page.locator("#hash").inputValue(), "sha2");
  }
  for (const target of ["kem-generate", "kem-send-public", "kem-encapsulate", "kem-send-cipher", "kem-decapsulate"]) {
    await page.locator(`#guide-action[data-target="${target}"][aria-disabled="false"]`).click();
  }
  await page.locator("#guide-number").getByText("✓").waitFor();
  await page.locator("#kem-bob-cipher").fill("00");
  assert.notEqual(await page.locator("#guide-number").innerText(), "✓");
  assert.equal(await page.locator("#kem-decapsulate").isDisabled(), true);
  console.log(name, "three parameter links, ML-KEM exchange and invalid input passed");

  await open("/?world=radio");
  await page.locator(".milk-fm-band").filter({ hasText: "睡前留声机" }).click();
  await page.getByLabel("选择绘本旁白").selectOption("5");
  await page.locator('.milk-fm-route[href="/storybook?page=6"]').click();
  await page.locator(".reader-enlarge").click();
  await button("下一幅").click();
  await page.keyboard.press("Escape");
  await page.locator(".reader-lightbox").waitFor({state:"hidden"});
  assert.equal(new URL(page.url()).searchParams.get("page"), "7");
  await open("/storybook");
  await button("接着读第 7 页").click();
  await button("下一页").click();
  assert.equal(new URL(page.url()).searchParams.get("page"), "8");
  console.log(name, "radio, illustration viewer and bookmarks passed");

  await open("/research");
  const query = page.getByLabel("搜索研究全文");
  await query.fill("SMTP RFC9846");
  await query.press("Enter");
  await page.waitForURL(/research\?q=/);
  await page.locator('.research-card[id*="smtp"]').first().waitFor();
  console.log(name, "research lookup passed");

  await open("/pixel-postcard");
  await button("填充").click();
  await button("橡皮").click();
  const first = page.locator("#pixel-2-8");
  const original = await first.getAttribute("aria-label");
  await first.click();
  const erased = await first.getAttribute("aria-label");
  assert.notEqual(erased, original);
  await button("撤销").click();
  assert.equal(await first.getAttribute("aria-label"), original);
  await button("重做").click();
  assert.equal(await first.getAttribute("aria-label"), erased);

  await open("/sound-room");
  await button("海岸散步").click();
  await button("开始计时").click();
  await button("暂停计时").waitFor();
  await page.reload({waitUntil: "networkidle"});
  await button("暂停计时").click();
  assert.equal(await page.getByLabel("海浪", {exact: true}).inputValue(), "80");
  await button("重置").click();
  await button("开始计时").waitFor();

  await open("/time-desk");
  await page.getByLabel("选择添加城市").selectOption("Asia/Tokyo");
  await button("添加").click();
  await page.getByLabel("按东京当地时间选择").selectOption("8");
  assert.equal(await page.locator("#time-desk-time").inputValue(), "120");
  assert.equal(await page.getByLabel("按北京当地时间选择").inputValue(), "8");
  await button("移除东京").click();
  assert.equal(await page.getByLabel("按东京当地时间选择").count(), 0);
  console.log(name, "postcard editing, focus timer recovery and time zones passed");

  await open("/models");
  async function assertModel(label) {
    await page.locator('.model-gallery-stage canvas[aria-hidden="false"]').waitFor({timeout:30000});
    assert.equal(await page.locator(".model-gallery-photo").count(), 0);
    const stage = page.locator(".model-gallery-stage");
    const pixels = await stage.screenshot({path: `${output}/${name}-model-${label}.png`});
    const { channels } = await sharp(pixels).removeAlpha().stats();
    assert.ok(channels.some(channel => channel.stdev > 21), label + " model is blank");
  }
  // Check the first frame before any camera actions can trigger another render.
  await assertModel("initial");
  for (const viewport of [{width: 1440, height: 900}, {width: 390, height: 844}]) {
    await page.setViewportSize(viewport);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await assertModel(`resized-${viewport.width}`);
  }
  for (const model of ["双人合照", "奶蛙", "量仔"]) {
    await button(model).click();
    await page.locator(".model-gallery-status").filter({hasNotText: "正在载入"}).waitFor({timeout:30000});
    await button("侧面").click();
    assert.equal(await button("侧面").getAttribute("aria-pressed"), "true");
    await button("正面").click();
    await assertModel(model);
  }
  console.log(name, "all three model selections and views passed");
}
