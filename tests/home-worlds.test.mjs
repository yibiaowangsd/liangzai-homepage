import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { homeWorlds, resolveHomeWorld } from '../app/home-worlds/worlds.ts';

test('home layout names have unique, canonical URLs and reject unknown or duplicate query values', () => {
  assert.deepEqual(homeWorlds.map(({href}) => href), ['/', '/?world=town', '/?world=paper', '/?world=radio', '/?world=origami']);
  for (const {id} of homeWorlds) assert.equal(resolveHomeWorld(id), id);
  for (const value of [undefined, '', 'TOWN', 'theater', ['town', 'radio'], Object.create(null)]) {
    assert.equal(resolveHomeWorld(value), 'original');
  }
});

test('each home style is server rendered on its public entry point', async () => {
  const context = { waitUntil(p) { void p.catch(() => {}); }, passThroughOnException() {} };
  const env = { ASSETS: { fetch: async () => new Response(null, { status: 404 }) } };
  const edition = JSON.parse(await readFile(new URL('../news/inbox/2026-10-03.json', import.meta.url), 'utf8'));
  const item = edition.items[0];
  const previousFetch = globalThis.fetch;
  let available = true;
  globalThis.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (url.origin === 'https://api.wangyibiao.com' && url.pathname === '/api/news/featured') {
      return available
        ? Response.json({ edition_date: edition.date, data: [item] })
        : new Response(null, { status: 503 });
    }
    return previousFetch(input, init);
  };
  try {
    const { default: worker } = await import('../dist/server/index.js');
    for (const { id, href } of [...homeWorlds, { id: 'original', href: '/?world=town&world=radio' }]) {
      const response = await worker.fetch(new Request('https://example.test' + href), env, context);
      assert.equal(response.status, 200, href);
      const html = await response.text();
      assert.match(html, new RegExp('data-active-world="' + id + '"'), href);
      assert.equal([...html.matchAll(/<main\b[^>]*\bid="main-content"/g)].length, 1, href);
      assert.equal(html.includes('class="home-world-alt"'), id !== 'original', href);
      if (id !== 'radio' && id !== 'origami') assert.match(html, /href="\/naiwa-certificate"/, href);
      if (id === 'origami') assert.match(html, /href="\/news"/);
      if (id === 'paper') {
        assert.ok(html.includes(item.title), 'real edition appears in the editorial masthead layout');
        assert.ok(html.includes('/news/' + item.slug), 'paper includes a link to the actual story');
      }
    }
    available = false;
    const fallback = await worker.fetch(new Request('https://example.test/?world=paper'), env, context);
    assert.equal(fallback.status, 200);
    const fallbackHtml = await fallback.text();
    assert.match(fallbackHtml, /头版暂未送到/);
    assert.match(fallbackHtml, /href="\/naiwa-certificate"/);
  } finally {
    globalThis.fetch = previousFetch;
  }
});
