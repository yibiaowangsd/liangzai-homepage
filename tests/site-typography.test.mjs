import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { destinations, searchDestinations } from '../app/experience/destinations.ts';
import { primaryRoutes, projectGroups } from '../app/experience/project-groups.ts';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
test('primary routes are limited to the five main sections, all other sections remain searchable', () => {
  assert.deepEqual(primaryRoutes, ['/research', '/visual', '/pqc-practice', '/knowledge', '/news']);
  const directory = ['/', '/about', ...projectGroups.flatMap(group => group.paths)];
  assert.deepEqual(directory.sort(), destinations.map(item => item.href).sort());
  assert.equal(searchDestinations('CSR')[0].href, '/naiwa-certificate');
  assert.equal(searchDestinations('性能')[0].href, '/tracking/algorithms');
  assert.equal(searchDestinations('凯撒')[0].href, '/visual');
  assert.equal(searchDestinations('游乐场').length, 0);
});

test('the lab and the site use one palette and ship no alternate themes or character media', async () => {
  for (const css of ['app/globals.css', 'public/pqc-practice/studio.css']) {
    const content = await read(css);
    for (const token of ['--paper: #fbfaf6', '--ink: #212722', '--accent: #185846', '--line: #dcded4', '--serif: Georgia']) {
      assert.ok(content.includes(token), token);
    }
  }
  for (const source of ['app/layout.tsx', 'public/pqc-practice/index.html', 'public/pqc-practice/audit.html']) {
    const html = await read(source);
    assert.doesNotMatch(html, /\/(?:theme|theatre|assets\/naiwa|assets\/book-v2)\/|about-push|ThemePicker|data-pixel/);
    assert.doesNotMatch(html, /visitor-room|visitor-copy|\/api\/visitors/);
    assert.match(html, /liangzai-mark\.svg/);
  }
});
