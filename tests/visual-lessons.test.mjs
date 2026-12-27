import assert from 'node:assert/strict';
import test from 'node:test';
import { chapters, chapterFor } from '../app/visual/chapters.ts';
import { shiftLetter, letters, chord, cubic, signExample } from '../app/visual/lesson-math.ts';

test('the timeline has unique bookmarkable chapters with a fallback for unknown links', () => {
  assert.equal(new Set(chapters.map(item => item.id)).size, 12);
  assert.equal(chapterFor(undefined), chapters[0]);
  assert.equal(chapterFor('missing'), chapters[0]);
  for (const chapter of chapters) {
    assert.equal(chapterFor(chapter.id), chapter);
    assert.ok(chapter.steps.length >= 5);
    assert.equal(new URL(chapter.url).protocol, 'https:');
  }
});

test('the alphabet wraps from Z to A and each shift visits all letters exactly once', () => {
  assert.deepEqual(shiftLetter('Z', 3), { start: 25, sum: 28, end: 2, output: 'C' });
  for (let shift = 0; shift < 26; shift++) {
    const result = Array.from(letters, l => shiftLetter(l, shift).output).join('');
    assert.equal(result, letters.slice(shift) + letters.slice(0, shift));
  }
});

test('both lines intersect the plotted cubic at the marked points before reflection', () => {
  for (const [p, q, sum] of [[[-1, 1], [0, 1], [1,-1]], [[0, 1], [1,-1], [3, 5]]]) {
    const { third, result, slope, intercept } = chord(p, q);
    for (const [x, y] of [p, q, third]) {
      assert.equal(y ** 2, cubic(x));
      assert.equal(y, slope * x + intercept);
    }
    assert.deepEqual(result, sum);
    assert.deepEqual([third[0], -third[1]], result);
  }
});

test('the browser example signs and verifies UTF-8 text without exporting private key material', async () => {
  for (const message of ['明早九点见', '', '🔑']) {
    const result = await signExample(message);
    assert.equal(result.message, message);
    assert.equal(result.verified, true);
    assert.equal(result.size, 64);
    assert.match(result.key, /^04( [0-9a-f]{2}){5}$/);
    assert.match(result.signature, /^[0-9a-f]{2}( [0-9a-f]{2}){5}$/);
  }
});

test('the four-slot polynomial wraps with a sign change and 02 uses the AES reduction rule', async () => {
  const { multiplyByX } = await import('../app/visual/lesson-math.ts');
  const { double } = await import('../app/visual/block-math.ts');
  assert.deepEqual(multiplyByX([2, 3, 1, 5]), [12, 2, 3, 1]);
  assert.deepEqual(multiplyByX([2, 3, 1, 0]), [0, 2, 3, 1]);
  assert.equal(double(0x8c), 0x03);
  assert.equal(double(0x0c), 0x18);
});
