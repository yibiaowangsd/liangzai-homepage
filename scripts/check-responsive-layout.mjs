import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';
import { createUnexpectedFetchGuard } from '../tests/fixtures/unexpected-fetch.mjs';
import { checkProjectJourneys } from './check-project-journeys.mjs';

// Run the built Worker and static lab against a fixed edition. Neither the server
// nor the browser should contact the live news service, CA or an external CDN.
const fixture = async path => JSON.parse(await readFile(new URL('../news/' + path, import.meta.url), 'utf8'));
const edition = await fixture('inbox/2026-12-15.json');
const weekly = await fixture('weekly/2026-11-06.json');
const items = edition.items.map((item, index) => ({
  ...item, id: index + 1, tags: typeof item.tags === 'string' ? item.tags : JSON.stringify(item.tags),
  cover_image: null,
}));
const byCategory = Object.groupBy(items, item => item.category);
const newsAPI = 'https://api.wangyibiao.com/api/news/';
function newsResponse(url) {
  const route = url.pathname.slice('/api/news/'.length);
  if (route === 'weekly') return Response.json({ data: weekly });
  if (route === 'search') {
    const term = url.searchParams.get('q')?.toLowerCase();
    const data = items.filter(item => [item.title, item.summary, item.content].some(text => text?.toLowerCase().includes(term)));
    return Response.json({ data, meta: { total: data.length } });
  }
  if (route === 'featured') {
    const limit = Number(url.searchParams.get('limit')) || 6;
    return Response.json({ edition_date: edition.date, data: Object.values(byCategory).slice(0, limit).map(group => group[0]) });
  }
  if (route === 'editions') {
    const category = url.searchParams.get('category');
    const stories = category ? items.filter(item => item.category === category) : items;
    const { date, schema_version, coverage } = edition;
    return Response.json({
      data: [{ date, schema_version, coverage, total: stories.length, topics: Object.groupBy(stories, item => item.category) }],
      meta: { page: 1, pageSize: 1, totalDays: 1, totalPages: 1, dates: [date] },
    });
  }
  const item = items.find(item => item.slug === decodeURIComponent(route));
  return item ? Response.json(item) : new Response(null, { status: 404 });
}
const nativeFetch = globalThis.fetch;
const guard = createUnexpectedFetchGuard();
globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.href.startsWith(newsAPI) && (init?.method || input.method || 'GET') === 'GET') return newsResponse(url);
  return guard.fetch(input, init);
};
const { default: worker } = await import('../dist/server/index.js');
const clientRoot = resolve('dist/client');
const types = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.webp': 'image/webp',
  '.png': 'image/png', '.woff2': 'font/woff2',
};
async function asset(input) {
  const file = resolve(clientRoot, '.' + decodeURIComponent(new URL(typeof input === 'string' ? input : input.url).pathname));
  if (!file.startsWith(clientRoot + sep)) return new Response(null, { status: 404 });
  try {
    if (!(await stat(file)).isFile()) return new Response(null, { status: 404 });
    return new Response(await readFile(file), { headers: { 'Content-Type': types[extname(file)] || 'application/octet-stream' } });
  } catch (error) {
    if (error.code === 'ENOENT') return new Response(null, { status: 404 });
    throw error;
  }
}
const server = createServer(async (incoming, outgoing) => {
  try {
    const body = [];
    if (incoming.method === 'POST') for await (const chunk of incoming) body.push(chunk);
    const request = new Request('http://' + incoming.headers.host + incoming.url, {
      headers: incoming.headers, method: incoming.method, body: body.length ? Buffer.concat(body) : undefined,
    });
    const file = await asset(request);
    const response = file.status === 404 ? await worker.fetch(request, { ASSETS: { fetch: asset } }, {
      waitUntil(promise) { void promise.catch(console.error); }, passThroughOnException() {},
    }) : file;
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    outgoing.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    outgoing.writeHead(500);
    outgoing.end(String(error));
  }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = 'http://127.0.0.1:' + server.address().port;
const failures = [];
async function offlinePage(browser, name, options = {}) {
  const context = await browser.newContext({ reducedMotion: 'reduce', serviceWorkers: 'block', ...options });
  // The offline HTTP fixture cannot upgrade sockets. Exercise the real chat
  // UI with deterministic frames here and the DO separately in visitor-room.test.mjs.
  await context.routeWebSocket(base.replace('http:', 'ws:') + '/api/visitors', socket => {
    socket.onMessage(raw => {
      if (raw === 'ping') return socket.send('pong');
      const message = JSON.parse(raw);
      const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
      if (!uuid.test(message.type === 'join' ? message.token : message.id))
        failures.push(name + ': invalid session or message ID');
      if (message.type === 'join') {
        socket.send(JSON.stringify({ type: 'welcome', alias: 'Kyber · 059B' }));
        socket.send(JSON.stringify({ type: 'presence', count: 2 }));
      } else if (message.type === 'say') {
        socket.send(JSON.stringify({ ...message, type: 'message', alias: 'Kyber · 059B', time: Date.now() }));
        socket.send(JSON.stringify({ type: 'message', alias: 'Falcon · 743A', text: '你好！我在读 <b>ML-KEM</b>。', time: Date.now() }));
      }
    });
  });
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === base && (request.method() === 'GET' || (request.method() === 'POST' && url.pathname === '/research/lookup'))) return route.continue();
    if (url.href.startsWith(newsAPI) && request.method() === 'GET') {
      const response = newsResponse(url);
      return route.fulfill({
        status: response.status, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' },
        body: await response.text(),
      });
    }
    failures.push(name + ' unexpected request: ' + request.method() + ' ' + url.origin + url.pathname);
    await route.abort();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', error => failures.push(name + ' ' + page.url() + ': ' + error.message));
  page.on('response', response => {
    if (response.status() >= 400 && ['image', 'stylesheet', 'script', 'font'].includes(response.request().resourceType())) {
      failures.push(name + ' failed asset: ' + response.status() + ' ' + response.url());
    }
  });
  return page;
}

const journeysOnly = process.argv.includes('--journeys');
const projectsOnly = process.argv.includes('--projects');
const output = process.argv.includes('--screenshots') ? resolve('outputs/responsive') : null;
const engines = process.env.CHROMIUM_PATH
  ? { chromium: { launch: () => chromium.launch({ executablePath: process.env.CHROMIUM_PATH }) } }
  : { chromium, firefox, webkit };
const viewports = [
  [320, 568], [390, 844], [430, 932], [640, 360], [768, 1024], [1024, 768],
  [1180, 757], [1280, 720], [1440, 900], [1920, 1080], [2560, 1440], [3440, 1440], [3840, 2160],
].filter(([width]) => !projectsOnly || [320, 390, 768, 1024, 1440].includes(width));
const article = '/news/' + items[0].slug;
const routes = [
  '/', '/news', article, '/news/subscribe', '/news/weekly',
  '/knowledge', '/notebook', '/research/tlcp-benchmark',
  '/research', '/research/smtp-starttls-hybrid-offer', '/topics', '/topics/uvw-kem',
  '/tracking', '/tracking/performance', '/tracking/protocols/tls',
  '/pqc-arsenal', '/pqc-practice/index.html', '/pqc-practice/audit.html', '/naiwa-certificate', '/about',
];
const mainLinks = ['/news', '/research', '/knowledge', '/pqc-practice', '/about'];

// A two-row masthead is valid on mobile. Check the actual controls, not the
// bounding rect of the nav container, which may include empty space.
async function checkLayout(page, route) {
  const layout = await page.evaluate(() => {
    const rect = el => {
      const { left, right, top, bottom, width, height } = el.getBoundingClientRect();
      return { left, right, top, bottom, width, height };
    };
    const header = document.querySelector('header.site-chrome');
    const nav = [...header.querySelectorAll('.desktop-nav a')];
    const controls = [...header.querySelectorAll('.brand, .desktop-nav a, visitor-room, .jump-trigger, .language-picker')];
    const h1 = document.querySelector('main h1');
    return {
      width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth,
      links: nav.map(link => link.pathname),
      current: nav.filter(link => link.hasAttribute('aria-current')).map(link => link.pathname),
      controls: controls.map(el => ({ name: el.getAttribute('aria-label') || el.textContent.trim(), ...rect(el) })),
      title: rect(h1), titleSize: parseFloat(getComputedStyle(h1).fontSize),
      articleBody: document.querySelector('.article-body')?.getBoundingClientRect().width,
      homeSections: [...document.querySelectorAll('.home-hero, #morning, #research, #projects')].map(rect),
    };
  });
  assert.ok(layout.scroll <= layout.width + 1, 'horizontal overflow: ' + layout.scroll + '/' + layout.width);
  assert.deepEqual(layout.links, mainLinks, 'the same five main sections must be reachable');
  const section = route.startsWith('/topics') ? '/news'
    : route.startsWith('/tracking') ? '/knowledge'
    : route === '/pqc-arsenal' || route === '/naiwa-certificate' ? '/pqc-practice'
    : mainLinks.find(path => route === path || route.startsWith(path + '/'));
  assert.deepEqual(layout.current, section ? [section] : [], 'active section for ' + route);
  const inside = box => box.left >= -1 && box.right <= layout.width + 1 && box.height > 0 && box.width > 0;
  assert.ok(inside(layout.title), 'page title is hidden or outside the viewport');
  for (const [index, a] of layout.controls.entries()) {
    assert.ok(inside(a), 'header control is hidden or outside the viewport: ' + a.name);
    for (const b of layout.controls.slice(index + 1)) {
      const overlap = Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
        Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
      assert.ok(!overlap, 'overlapping header controls: ' + a.name + ' / ' + b.name);
    }
  }
  if (route === article) {
    assert.ok(layout.articleBody >= 240 && layout.articleBody <= 928, 'article reading width: ' + layout.articleBody);
  }
  if (route === '/') {
    assert.ok(layout.titleSize >= 24 && layout.titleSize <= 96, 'home title size: ' + layout.titleSize);
    assert.equal(layout.homeSections.length, 4, 'hero, news, research and practice sections');
    assert.ok(layout.homeSections.every(inside), 'a home section is hidden or outside the viewport');
    for (const section of layout.homeSections.slice(1)) {
      assert.ok(section.top >= layout.homeSections[0].bottom - 1, 'content overlaps the opening section');
    }
  }
}

let checked = 0;
async function checkMatrix(browser, name) {
  const page = await offlinePage(browser, name);
  try {
    for (const route of routes) {
      const response = await page.goto(base + route, { waitUntil: 'networkidle' });
      assert.equal(response.status(), 200, name + ' ' + route + ' loads');
      for (const selector of ['header.site-chrome .brand', 'visitor-room .entry.live', '.jump-trigger', 'main#main-content h1', '.site-footer']) {
        await page.locator(selector).first().waitFor();
      }
      if (!route.startsWith('/pqc-practice/')) await page.locator('.language-picker').waitFor();
      const slug = route === '/' ? 'home' : route.slice(1).replaceAll('/', '-');
      for (const [width, height] of viewports) {
        const label = [name, route, width + '×' + height].join(' ');
        const filename = [name, slug, width].join('-');
        await page.setViewportSize({ width, height });
        await page.evaluate(() => document.fonts.ready);
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        try {
          await checkLayout(page, route);
          if (output && [320, 390, 1440].includes(width)) {
            await page.screenshot({ path: resolve(output, filename + '.png') });
            if (route === '/') await page.screenshot({ path: resolve(output, filename + '-full.png'), fullPage: true });
          }
          checked++;
        } catch (error) {
          const overflow = await page.evaluate(() => [...document.querySelectorAll('body *')]
            .filter(el => el.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
            .slice(0, 8).map(el => [el.tagName, el.id, el.className, Math.round(el.getBoundingClientRect().right)]));
          if (output) await page.screenshot({ path: resolve(output, 'failed-' + filename + '.png') });
          const detail = label + ' ' + error.message + ' overflow=' + JSON.stringify(overflow);
          console.error(detail);
          failures.push(detail);
        }
      }
    }
  } finally {
    await page.context().close();
  }
}

// Cover the speech bubble itself with a touch input, including mobile
// engines without the native UUID generator or modal dialog support.
async function checkVisitorTouch(browser, name) {
  for (const profile of ['touch', 'no-uuid', 'no-modal', 'legacy', 'offline']) {
    const mobile = await offlinePage(browser, name + '/' + profile, {
      hasTouch: true, isMobile: name !== 'firefox', viewport: { width: 360, height: 720 },
    });
    try {
      await mobile.addInitScript(mode => {
        if (mode === 'no-uuid' || mode === 'legacy')
          Object.defineProperty(crypto, 'randomUUID', { value: undefined });
        if (mode === 'no-modal' || mode === 'legacy')
          Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { value: undefined });
      }, profile);
      await mobile.goto(base + '/', { waitUntil: 'networkidle' });
      const chat = mobile.locator('visitor-room');
      const trigger = chat.locator('.entry');
      const panel = chat.getByRole('dialog');
      if (profile === 'offline') await mobile.context().setOffline(true);
      await trigger.tap({ position: { x: 9, y: 20 } });
      await panel.waitFor({ state: 'visible', timeout: 2000 });
      if (profile === 'offline') {
        await panel.getByText('连接已断开', { exact: true }).first().waitFor();
        await mobile.context().setOffline(false);
      }
      await panel.getByRole('button', { name: '关闭' }).tap();
      await panel.waitFor({ state: 'hidden' });
      await trigger.tap({ position: { x: 29, y: 20 } });
      await panel.waitFor({ state: 'visible' });
      await panel.getByRole('textbox').fill('触屏测试');
      await panel.getByRole('button', { name: '发送' }).tap();
      await panel.getByText('触屏测试', { exact: true }).waitFor();
      if (output) await mobile.screenshot({ path: resolve(output, name + '-room-' + profile + '.png') });
      if (profile === 'legacy') {
        await mobile.touchscreen.tap(6, 10);
        await panel.waitFor({ state: 'hidden' });
        for (const path of ['/pqc-practice/index.html', '/pqc-practice/audit.html']) {
          await mobile.goto(base + path, { waitUntil: 'networkidle' });
          await trigger.tap();
          await panel.waitFor({ state: 'visible' });
          await panel.getByRole('button', { name: '关闭' }).tap();
        }
      }
      console.log(name, profile, 'visitor taps, close, reopen and send passed');
    } catch (error) {
      if (output) await mobile.screenshot({ path: resolve(output, name + '-room-' + profile + '-failed.png') });
      failures.push(name + '/' + profile + ': ' + error.message);
    } finally {
      await mobile.context().close();
    }
  }
}

try {
  if (output) await mkdir(output, { recursive: true });
  for (const [name, engine] of Object.entries(engines)) {
    const browser = await engine.launch();
    try {
      await checkVisitorTouch(browser, name);
      if (process.argv.includes('--visitor-only')) continue;
      if (!journeysOnly) await checkMatrix(browser, name);
      await checkProjectJourneys(await offlinePage(browser, name), base, output, name);
    } finally {
      await browser.close();
    }
  }
} finally {
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
  globalThis.fetch = nativeFetch;
}
assert.deepEqual(guard.attempts, [], 'unexpected Worker fetches');
assert.deepEqual(failures, [], failures.join('\n'));
if (checked) console.log(checked + ' viewport/route/engine combinations passed');
