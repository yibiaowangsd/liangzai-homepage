import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');

test('literal page headings omit sentence-ending full stops but preserve body prose', async () => {
  for (const item of await readdir(new URL('../app/', import.meta.url), { recursive: true })) {
    if (!item.endsWith('.tsx')) continue;
    const source = await read('app/' + item);
    for (const heading of source.matchAll(/<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]>/g)) {
      assert.doesNotMatch(heading[1], /。/, item);
    }
  }
});

test('both laboratory surfaces keep large payloads within a scrollable area', async () => {
  const css = await read('public/pqc-practice/studio.css');
  assert.match(css, /\.packet-data[^}]*max-height: 155px; overflow: auto/);
  assert.match(css, /\.packet-data[^}]*max-width: 100%; overflow-wrap: anywhere/);
});

test('reading sections share a heading component', async () => {
  for (const file of ['news/page', 'news/weekly/page', 'topics/page', 'topics/[slug]/page', 'research/page', 'research/[slug]/page', 'tracking/[[...parts]]/page']) {
    assert.match(await read('app/' + file + '.tsx'), /<PageIntro\b/, file);
  }
});

test('weekly summary no longer sits in the subscription banner grid', async () => {
  const page = await read('app/news/weekly/page.tsx');
  assert.doesNotMatch(page, /news-subscription-banner/);
  assert.match(page, /className="weekly-summary"/);
  assert.match(page, /content\.split\(\/\\n\\s\*\\n\/\)/);
});
