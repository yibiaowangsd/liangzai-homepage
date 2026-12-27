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
  assert.equal(searchDestinations('凯撒')[0].href, '/visual?chapter=caesar');
  assert.equal(searchDestinations('游乐场').length, 0);
});

test('the lab and the site use one palette and ship no alternate themes or character media', async () => {
  const foregrounds = ['ink', 'accent', 'muted', 'rust'];
  const surfaces = ['paper', 'wash', 'selected'];
  const palette = async path => {
    const css = await read(path);
    assert.match(css, /--serif: Georgia/);
    const colors = Object.fromEntries([...css.matchAll(/--([a-z-]+):\s*#([a-f0-9]{6});/gi)]
      .map(([, token, color]) => [token, color]));
    return Object.fromEntries([...foregrounds, ...surfaces, 'line'].map(token => {
      assert.ok(colors[token], path + ' is missing ' + token);
      return [token, colors[token]];
    }));
  };
  const site = await palette('app/globals.css');
  assert.deepEqual(await palette('public/pqc-practice/studio.css'), site);
  // WCAG relative luminance and AA threshold for normal-sized text.
  const luminance = hex => {
    const [r, g, b] = hex.match(/../g).map(pair => {
      const c = parseInt(pair, 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  for (const fg of foregrounds) {
    for (const bg of surfaces) {
      const ratio = (luminance(site[bg]) + 0.05) / (luminance(site[fg]) + 0.05);
      assert.ok(ratio >= 4.5, fg + ' on ' + bg + ' has a contrast of ' + ratio.toFixed(2));
    }
  }
  for (const source of ['app/layout.tsx', 'public/pqc-practice/index.html', 'public/pqc-practice/audit.html']) {
    const html = await read(source);
    assert.doesNotMatch(html, /\/(?:theme|theatre|assets\/naiwa|assets\/book-v2)\/|about-push|ThemePicker|data-pixel/);
    assert.doesNotMatch(html, /visitor-room|visitor-copy|\/api\/visitors/);
    assert.match(html, /liangzai-mark\.svg/);
  }
});
