import assert from "node:assert/strict";
import test from "node:test";
import { readdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";

const developmentPreviewMeta =
  /<meta(?=[^>]*\bname=["']codex-preview["'])(?=[^>]*\bcontent=["']development["'])[^>]*>/i;

test("renders the homepage: Naiwa, the latest dispatch and the practice destination", async (t) => {
  const requests = [];
  // Install before importing the Worker: vinext captures global fetch on first
  // use. An actual fixture also proves HomeDispatch did not hide a fetch error.
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const method = init?.method ?? (input instanceof Request ? input.method : "GET");
    requests.push(`${method} ${url.origin}${url.pathname}`);
    assert.equal(method, "GET");
    assert.equal(url.origin, "https://api.wangyibiao.com");
    assert.equal(url.pathname, "/api/news/featured");
    return Response.json({ edition_date: "2026-10-02", data: [{
      id: 1, slug: "homepage-fixture", title: "首页离线新闻样本", summary: "确定性的首页渲染回归数据。",
      category: "protocol", tags: null, source_name: "测试来源", source_url: "https://example.test/source",
      cover_image: null, published_at: "2026-10-02T07:00:00Z",
    }] });
  });

  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  const response = await worker.fetch(
    new Request("http://localhost/", {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );

  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);
  const html = await response.text();
  assert.deepEqual(requests, ["GET https://api.wangyibiao.com/api/news/featured"]);
  assert.match(html, /首页离线新闻样本/);
  assert.doesNotMatch(html, /暂时无法读取最新简报/);
  assert.match(html, developmentPreviewMeta);
  assert.match(html, /量仔小传/);
  assert.match(html, /星际漫游/);
  for (const route of [
    "/naiwa-certificate",
    "/storybook",
    "/archive",
    "/pqc-arsenal",
    "/pqc-practice",
    "/about",
  ]) {
    assert.ok(html.includes(`href="${route}"`), `Homepage links to ${route}`);
  }
  assert.match(html, /<a\b(?=[^>]*\bdata-tone="milk")(?=[^>]*\bhref="\/pqc-practice")[^>]*>进入密码实验室<\/a>/);
  assert.match(html, /打开显示设置/);
  assert.match(html, /喂自己/);
  assert.match(html, /奶蛙/);
  assert.match(html, /\/assets\/naiwa\/sit\.webp/);
  assert.match(html, /戳一下奶蛙，换一个问题/);
  assert.match(html, /milk-gauge/);
  assert.match(html, /嘘，奶蛙睡着了/);
  assert.doesNotMatch(html, /播放序幕|cinema-entrance|奶娃/);
  assert.match(html, /href="\/models"/);
  assert.doesNotMatch(html, /href="\/observatory"/);
  assert.match(html, /最新简报/);
  assert.doesNotMatch(html, /guardian-static|guardian-image-burst|随指针转动的蓝色数学纽结/);
  assert.doesNotMatch(
    html,
    /(?:src|href)="[^"]*(?:hero-scene|InteractiveGuardian|QuantumAtmosphere|QuantumSculpture)[^"]*\.js/,
  );
  assert.doesNotMatch(html, /guardian-gestures|guardian-hello|量仔局部动作/);
  assert.doesNotMatch(html, /宇宙序章|film-launch|film-dialog/);
  assert.doesNotMatch(html, /<video\b/);
  assert.doesNotMatch(html, /<audio\b/);
});

test("the certificate preview delivers its accessible SVG title before hydration", async () => {
  const { default: worker } = await import("../dist/server/index.js?certificate-test");
  const response = await worker.fetch(
    new Request("http://localhost/naiwa-certificate/souvenir"),
    { ASSETS: { fetch: async () => new Response(null, { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /<title id="nc-paper-description">预览的奶蛙证书，授予你的名字「奶瓶守护员」，见证人奶瀛<\/title>/);
});

test("each CA counter has a distinct address, one task, and a visible Nailong reminder", async () => {
  const { default: worker } = await import("../dist/server/index.js?ca-counters");
  const steps = [["", "向奶CA申请证书"], ["/prepare", "准备你的签名申请书"], ["/submit", "把 CSR 交给奶CA"],
    ["/issue", "查看奶CA签发回执"], ["/collect", "领取你的奶证书"], ["/fields", "和小量仔逐字段读证"], ["/verify", "验证奶CA的签名"]];
  for (const [path, title] of steps) {
    const response = await worker.fetch(new Request("http://localhost/naiwa-certificate" + path),
      { ASSETS: { fetch: async () => new Response(null, { status: 404 }) } }, { waitUntil() {}, passThroughOnException() {} });
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.ok(html.includes("<h1>" + title + "</h1>"));
    assert.ok(html.includes("<h2>奶龙提醒</h2>"));
    for (const [other, heading] of steps) if (other !== path) assert.ok(!html.includes("<h1>" + heading + "</h1>"));
  }
});

test("renders the interactive storybook route", async () => {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("storybook-test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  const response = await worker.fetch(
    new Request("http://localhost/storybook", {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );

  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /量子星守护者/);
  assert.match(html, /narration-v3\/00-intro\.mp3/);
  assert.match(html, /继续旁白/);
  assert.match(html, /跳到第 7 页：两个人仍在后退/);
  assert.match(html, /跳到第 8 页：他们本就是老战友/);
  assert.doesNotMatch(html, /CHAPTER 07 \/ 回响/);
  assert.match(html, /共 11 页/);
  assert.match(html, /Kyber 与 Aigis/);
  assert.match(html, /合体绝技靓龙/);
  assert.match(html, /奶蛙在听/);
});

test("renders the redesigned character archive", async () => {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("archive-test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);
  const response = await worker.fetch(
    new Request("http://localhost/archive"),
    {
      ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) },
    },
    { waitUntil() {}, passThroughOnException() {} },
  );
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /角色档案 001/);
  assert.match(html, /角色档案 002/);
  assert.match(html, /id="naiwa"/);
  assert.match(html, /\/assets\/naiwa\/stand\.webp/);
  assert.match(html, /密码图鉴/);
});

test("renders the PQC arsenal route with all four algorithms", async () => {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("arsenal-test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  const response = await worker.fetch(
    new Request("http://localhost/pqc-arsenal", {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );

  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /密码图鉴/);
  assert.match(html, /旧武器为何失效/);
  assert.match(html, /Module-LWE 核心样本/);
  assert.match(html, /Implicit reject/);
  assert.match(html, /HASH TREES/);
  assert.match(html, /FIPS 206/);
  for (const algorithm of ["ML-KEM", "ML-DSA", "SLH-DSA", "FN-DSA"]) {
    assert.match(html, new RegExp(algorithm));
  }
});

test("renders the human profile without invented credentials or private contact details", async () => {
  const { default: worker } = await import("../dist/server/index.js");
  const response = await worker.fetch(
    new Request("http://localhost/about"),
    {
      ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) },
    },
    { waitUntil() {}, passThroughOnException() {} },
  );
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /关于我/);
  assert.match(html, /WANG YIBIAO/);
  assert.match(html, /PQC 与 QKD/);
  assert.match(html, /https:\/\/github.com\/yibiaowangsd/);
  assert.doesNotMatch(html, /foxmail|博士|首席|教授/);
});

test("SSR animation module does not start a Worker-forbidden timer", async () => {
  const assets = new URL("../dist/server/ssr/assets/", import.meta.url);
  const motionBundle = (await readdir(assets)).find((name) =>
    /^Motion-.*\.js$/.test(name),
  );
  assert.ok(
    motionBundle,
    "Animation SSR module exists in the production build",
  );
  const script = `
    globalThis.setTimeout = () => { throw new Error("Timer during SSR module initialization"); };
    globalThis.setInterval = () => { throw new Error("Interval during SSR module initialization"); };
    await import(${JSON.stringify(new URL(motionBundle, assets).href)});
  `;
  const child = spawnSync(
    process.execPath,
    ["--input-type=module", "-e", script],
    {
      encoding: "utf8",
      timeout: 10000,
    },
  );
  assert.equal(child.status, 0, child.stderr || String(child.error || ""));
});

test("models live in their own SSR-safe gallery with independent controls", async () => {
  const { default: worker } = await import("../dist/server/index.js");
  const response = await worker.fetch(new Request("http://localhost/models"),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} });
  assert.equal(response.status, 200);
  const html = await response.text();
  for (const label of ["模型鉴赏", "量仔", "奶蛙", "双人合照", "正面", "侧面", "背面", "自动旋转", "重置视角", "放大模型", "缩小模型"])
    assert.ok(html.includes(label), label);
  assert.doesNotMatch(html, /长按唤醒|轻点量仔三次/);
});
