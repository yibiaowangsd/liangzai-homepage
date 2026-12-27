import assert from "node:assert/strict";
import test from "node:test";

const developmentPreviewMeta =
  /<meta(?=[^>]*\bname=["']codex-preview["'])(?=[^>]*\bcontent=["']development["'])[^>]*>/i;

test("renders the homepage: the latest research, the latest dispatch and the practice destination", async (t) => {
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
  assert.doesNotMatch(html, /简报暂时无法更新|visitor-room|\/api\/visitors/);
  assert.match(html, /让两端得到同一把密钥/);
  assert.match(html, /id="research".*id="lab".*id="morning"/s);
  assert.match(html, developmentPreviewMeta);
  assert.match(html, /抗量子密码与安全协议/);
  assert.match(html, /最新研究/);
  assert.match(html, /前沿简报/);
  assert.match(html, /href="\/news\/homepage-fixture\?date=2026-10-02"/);
  assert.match(html, /href="\/research\/[^"]+"/);
  for (const route of [
    "/news", "/research", "/topics", "/visual", "/visual?chapter=rotor", "/tracking/algorithms",
    "/tracking/products", "/tracking/performance", "/tracking/policies",
    "/naiwa-certificate", "/pqc-arsenal", "/pqc-practice", "/about", "/news/subscribe",
  ]) assert.ok(html.includes(`href="${route}"`), `Homepage links to ${route}`);
  for (const preset of ["ml-kem&amp;variant=768", "ml-dsa&amp;variant=65", "slh-dsa&amp;variant=128s&amp;hash=sha2"]) {
    assert.ok(html.includes("/pqc-practice/index.html?algorithm=" + preset), preset);
  }
  assert.doesNotMatch(html, /奶蛙|奶娃|量仔小传|风格切换|打开显示设置|milk-gauge|<audio|<video|\/theatre\/|\/theme\//);
});

test("each step of certificate enrollment has a distinct address and task", async () => {
  const { default: worker } = await import("../dist/server/index.js?ca-counters");
  const steps = [["", "证书实验"], ["/prepare", "准备证书签名请求"], ["/submit", "核对并提交申请"],
    ["/issue", "签发回执"], ["/collect", "领取证书"], ["/fields", "解读证书字段"], ["/verify", "验证证书签名"]];
  for (const [path, title] of steps) {
    const response = await worker.fetch(new Request("http://localhost/naiwa-certificate" + path),
      { ASSETS: { fetch: async () => new Response(null, { status: 404 }) } }, { waitUntil() {}, passThroughOnException() {} });
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.ok(html.includes("<h1>" + title + "</h1>"));
    assert.doesNotMatch(html, /奶龙提醒|奶蛙证书/);
    for (const [other, heading] of steps) if (other !== path) assert.ok(!html.includes("<h1>" + heading + "</h1>"));
  }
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
  assert.match(html, /算法图鉴/);
  assert.match(html, /量子计算与公钥密码/);
  assert.match(html, /带误差的线性关系/);
  assert.match(html, /隐式拒绝/);
  assert.match(html, /SLH-DSA/);
  assert.match(html, /FIPS 203/);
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
  assert.match(html, /Wang Yibiao/);
  assert.match(html, /PQC 与 QKD/);
  assert.match(html, /https:\/\/github.com\/yibiaowangsd/);
  assert.doesNotMatch(html, /foxmail|博士|首席|教授/);
});

test("failed featured news shows distinct dated links to locally available topic entries", async t => {
  t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 503 }));
  const { default: worker } = await import("../dist/server/index.js?local-briefing");
  const render = async path => {
    const response = await worker.fetch(new Request("https://site.test" + path),
      { ASSETS: { fetch: async () => new Response(null, { status: 404 }) } },
      { waitUntil() {}, passThroughOnException() {} });
    assert.equal(response.status, 200);
    return response.text();
  };
  const html = await render("/");
  assert.match(html, /简报暂时无法更新，先看看专题里的这几条/);
  const articles = [...html.matchAll(/href="(\/topics\/[a-z0-9-]+)#(event-[0-9a-f]+)"/g)];
  assert.equal(articles.length, 3);
  assert.equal(new Set(articles.map(match => match[2])).size, 3);
  for (const [, path, id] of articles) {
    assert.ok((await render(path)).includes('id="' + id + '"'));
  }
});

test("the retired visitor endpoint cannot upgrade a connection and the certificate service remains", async () => {
  const worker = await import("../dist/server/index.js?removed-chat");
  assert.equal(Object.hasOwn(worker, "VisitorRoom"), false);
  assert.equal(typeof worker.NaiwaAuthority, "function");
  const response = await worker.default.fetch(
    new Request("https://site.test/api/visitors", { headers: { Origin: "https://site.test", Upgrade: "websocket" } }),
    { ASSETS: { fetch: async () => new Response(null, { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} });
  assert.equal(response.status, 404);
});
