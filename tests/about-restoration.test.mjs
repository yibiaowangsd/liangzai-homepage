import test from 'node:test';
import assert from 'node:assert/strict';

const { default: worker } = await import('../dist/server/index.js');
const render = path => worker.fetch(new Request('https://example.test' + path), {
  ASSETS: { fetch: async () => new Response('missing', { status: 404 }) },
}, { waitUntil() {}, passThroughOnException() {} });

test('retired batch-workspace bookmarks return to the original laboratory', async () => {
  for (const path of ['/pqc-practice/interop', '/pqc-practice/interop.html']) {
    const response = await render(path);
    assert.equal(response.status, 307);
    assert.equal(new URL(response.headers.get('location'), 'https://example.test').pathname, '/pqc-practice/index.html');
  }
});

test('retired pages send bookmarks to the home page without loading a theme', async () => {
  for (const route of ['archive','models','storybook','milk-family/naiwa','play','pet','pixel-postcard','daily-play','sidequests','time-desk','sound-room','wo','observatory']) {
    const response = await render('/' + route);
    assert.equal(response.status, 307, route);
    assert.equal(new URL(response.headers.get('location'), 'https://example.test').pathname, '/');
  }
});

test('retained technical pages link directly to the current lab', async () => {
  const response = await render('/topics/ml-kem');
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.doesNotMatch(html, /pqc-practice\/interop/);
  assert.match(html, /pqc-practice\//);
});

test('retired directory and lab routes keep bookmark parameters', async () => {
  for (const [path, target] of [
    ['/tracking', '/tracking/algorithms'],
    ['/pqc-practice', '/pqc-practice/index.html'],
  ]) {
    const query = '?algorithm=ml-kem&variant=768';
    const result = await render(path + query);
    assert.equal(result.status, 307);
    const url = new URL(result.headers.get('location'), 'https://example.test');
    assert.equal(url.pathname + url.search, target + query);
  }
});
