import test from 'node:test';
import assert from 'node:assert/strict';
import { area, blank, fillRegion, side } from '../app/pixel-postcard/pixels.ts';
import { restoreClock } from '../app/sound-room/clock.ts';
import { cities, findNextWindow, lastDate } from '../app/time-desk/time.ts';

test('a paint bucket changes one connected region and keeps undo snapshots intact', () => {
  const source = blank();
  assert.equal(fillRegion(source, { x: 1, y: 1 }, 0), source);
  assert.deepEqual(fillRegion(source, { x: 8, y: 8 }, 2), Array(area).fill(2));
  assert.deepEqual(source, blank());

  // The second row starts next to the first row in memory, but not on the canvas.
  for (const index of [side - 1, side, 2 * side, 2 * side + 1, 3 * side + 2]) source[index] = 1;
  const filled = fillRegion(source, { x: 0, y: 1 }, 0);
  assert.deepEqual(filled.flatMap((cell, i) => cell ? [i] : []), [side - 1, 3 * side + 2]);
  assert.equal(source.filter(Boolean).length, 5);
});

test('only the remaining part of a focus session survives a page revisit', () => {
  const running = JSON.stringify({ minutes: 5, deadline: 301_000, remaining: 0 });
  assert.deepEqual(restoreClock(running, 101_000), { minutes: 5, remaining: 200_000, deadline: 301_000 });
  assert.deepEqual(restoreClock(running, 501_000), { minutes: 5, remaining: 0, deadline: null });
  const paused = { minutes: 15, remaining: 812_000, deadline: null };
  assert.deepEqual(restoreClock(JSON.stringify(paused), 1_000_000), paused);
  for (const raw of [null, 'bad', '{}', '{"minutes":5,"deadline":null,"remaining":-1}', '{"minutes":5,"deadline":9999999}']) {
    assert.equal(restoreClock(raw, 1234), null);
  }
});

test('the next work window rolls through weekends and summer-time changes', () => {
  const city = name => cities.find(item => item.name === name);
  const pair = [city('伦敦'), city('纽约')];
  assert.deepEqual(findNextWindow('2026-03-06', pair), { date: '2026-03-09', minute: 13 * 60 });
  assert.deepEqual(findNextWindow('2026-12-11', pair), { date: '2026-12-14', minute: 14 * 60 });
  assert.equal(findNextWindow('2026-12-11', [...pair, city('北京')]), null);
  assert.equal(findNextWindow(lastDate, pair), null);
  assert.equal(findNextWindow('', pair), null);
});
