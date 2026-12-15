import test from 'node:test';
import assert from 'node:assert/strict';
test('built dossiers render archived evidence and preserve broken-link behavior', async () => {
  const { default: worker } = await import('../dist/server/index.js');
  async function render(path) {
    const response = await worker.fetch(new Request('https://example.test' + path), { ASSETS: { fetch: async () => new Response('missing', { status: 404 }) } }, { waitUntil() {}, passThroughOnException() {} });
    return { status: response.status, html: await response.text() };
  }
  const list = await render('/topics');
  assert.equal(list.status, 200); assert.match(list.html, /专题追踪/); assert.match(list.html, /UVW-KEM/);
  const topic = await render('/topics/uvw-kem');
  assert.equal(topic.status, 200); assert.match(topic.html, /kem-38-8/); assert.match(topic.html, /2026-09-26/); assert.match(topic.html, /快照之后/);
  assert.equal((await render('/topics/does-not-exist')).status, 404);
});
