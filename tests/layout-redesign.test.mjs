import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { algorithms, getSelection, selectionQuery } from '../app/pqc-arsenal/catalog.ts';
import { readSelection, experimentLink } from '../public/pqc-practice/lab-selection.js';

test('guide and laboratory preserve the exact parameters of all 18 NIST selections', () => {
  const cases = [
    ['ml-kem', 'mlkem', ['512', '768', '1024']],
    ['ml-dsa', 'mldsa', ['44', '65', '87']],
    ['slh-dsa', 'slhdsa', ['128s', '128f', '192s', '192f', '256s', '256f']],
  ];
  const links = new Set();
  for (const [id, family, variants] of cases) {
    for (const variant of variants) {
      for (const hash of id === 'slh-dsa' ? ['sha2', 'shake'] : ['']) {
        const selected = getSelection(id, variant, hash);
        const query = selectionQuery(selected);
        assert.deepEqual(readSelection(query), { candidate: false, family, variant, hash });
        const url = new URL(experimentLink({ family, variant, hash }), 'https://example.org');
        const params = url.searchParams;
        const next = getSelection(params.get('algorithm'), params.get('variant'), params.get('hash'));
        assert.deepEqual(next, selected);
        links.add(query);
      }
    }
  }
  assert.equal(links.size, 18);
});

test('guide links reject unknown choices and select the intended default suites', () => {
  assert.equal(selectionQuery(getSelection('__proto__', 'oops', 'raw')), 'algorithm=ml-kem&variant=768');
  assert.equal(selectionQuery(getSelection('ml-dsa')), 'algorithm=ml-dsa&variant=65');
  assert.equal(selectionQuery(getSelection('slh-dsa', 'not-supported', 'raw')), 'algorithm=slh-dsa&variant=128f&hash=sha2');
  assert.equal(algorithms.find(item => item.id === 'fn-dsa').name, 'FN-DSA');
  for (const item of algorithms) {
    assert.ok(item.parameters.some(row => row.variant === item.defaultVariant));
    assert.equal(new Set(item.parameters.map(row => row.variant)).size, item.parameters.length);
  }
});

test('guide provides a searchable directory, navigable lessons and explicit laboratory actions', async () => {
  const source = await readFile(new URL('../app/pqc-arsenal/ArsenalLab.tsx', import.meta.url), 'utf8');
  assert.match(source, /type="search" value=\{catalogQuery\}/);
  assert.match(source, /没有匹配的算法/);
  assert.match(source, /aria-controls="algorithm-panel"/);
  assert.match(source, /item.id !== "fn-dsa"/);
  assert.match(source, /原理参考，未接入本地运行/);
  assert.match(source, /进入实验室选择/);
  assert.match(source, /selectionQuery\(selection\)/);
  assert.match(source, /naiwa-certificate\?profile=pq/);
  for (const id of ['break', 'math', 'weapons', 'loadout']) assert.ok(source.includes(`id="${id}"`));
  assert.doesNotMatch(source, /gsap|experience\/Motion|\/assets\//);
});
