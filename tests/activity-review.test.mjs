import assert from "node:assert/strict";
import test from "node:test";
import { findEpisodes, compareDays, metricId } from "../app/wo/review.ts";
import { parkedRound, shiftMove } from "../app/daily-play/history.ts";

test("review finds localized sources, assertions and favorites without changing stored titles", () => {
  const episode = { title: "步行", favorite: true, assertion: "INFERRED", sources: ["LOCATION"] };
  const days = [{ date: "2026-01-11", episodes: [episode, { ...episode, favorite: false }] }];
  assert.equal(findEpisodes(days, "位置 推测 收藏").results[0].episode, episode);
  assert.equal(findEpisodes(days, "01-11 location").total, 2);
  assert.equal(findEpisodes(days, "推测 收藏").total, 1);
  assert.equal(findEpisodes(days, "  ").total, 0);
  const many = findEpisodes([{ ...days[0], episodes: Array(115).fill(episode) }], "步行");
  assert.equal(many.total, 115);
  assert.equal(many.results.length, 100);
});

test("review comparison distinguishes absent, zero and unknown measurements and separates units", () => {
  const metres = { key: "distance", label: "距离", unit: "m", value: 500 };
  const kilometres = { ...metres, unit: "km", value: 1 };
  const { metrics, rows, maxima } = compareDays([metres, kilometres, { ...metres, value: null }, { ...metres, value: 0 }]
    .map(item => ({ metrics: [item], episodes: [] })));
  assert.equal(metrics.length, 2);
  assert.equal(maxima.get(metricId(metres)), 500);
  assert.equal(maxima.get(metricId(kilometres)), 1);
  assert.equal(rows[1].values.get(metricId(metres)), undefined);
  assert.equal(rows[2].values.get(metricId(metres)), null);
  assert.equal(rows[3].values.get(metricId(metres)), 0);
});

test("star grid undo and redo restore exact order without erasing hint usage", () => {
  const start = { progress: { moves: [0, 7], hints: 1 }, redo: [] };
  const undo = shiftMove(start, false);
  const empty = shiftMove(undo, false);
  assert.equal(shiftMove(empty, false), null);
  assert.equal(empty.progress.hints, 1);
  assert.deepEqual(empty.redo, [7, 0]);
  const restored = shiftMove(shiftMove(empty, true), true);
  assert.deepEqual(restored.progress, start.progress);
  assert.equal(shiftMove(restored, true), null);
});

test("star grid keeps the practice seed and discards earlier daily rounds when switching dates", () => {
  const daily = { session: { mode: "daily", day: "2026-01-11" } };
  const practice = { session: { mode: "practice", seed: "one" } };
  assert.equal(parkedRound(practice, { mode: "practice", seed: "two" }), practice);
  assert.equal(parkedRound(practice, daily.session), null);
  assert.equal(parkedRound(daily, daily.session), daily);
  assert.equal(parkedRound(daily, { mode: "daily", day: "2026-01-12" }), null);
});
