import test from "node:test";
import assert from "node:assert/strict";
import {
  firstMachine, firstRibbon, keywords, lookup, newSquare, ribbonLayout, runMachine,
  squareMessage, squareWindow, writeLetter,
} from "../app/visual/classical-desk-state.ts";
import { rotorLetters, vigenereTrace } from "../app/visual/classical-math.ts";

test("ribbon accepts only the next position, updates the paper, and can change circumference", () => {
  const wrong = writeLetter(firstRibbon, 2);
  assert.deepEqual(wrong, { ...firstRibbon, miss: 2 });
  assert.equal(writeLetter(wrong, -1), wrong);
  const first = writeLetter(wrong, 0);
  assert.equal(first.miss, null);
  assert.equal(writeLetter(first, 0), first);
  assert.equal(ribbonLayout(first).current.stripIndex, 3);
  assert.equal(ribbonLayout({ ...first, rows: 4 }).current.stripIndex, 4);
  const second = writeLetter(first, 3);
  assert.deepEqual(ribbonLayout({ ...second, rows: 4 }).written.slice(0, 5), [true, false, false, false, true]);
  for (const [rows, order, expected] of [
    [3, [0, 3, 6, 9, 1, 4, 7, 10, 2, 5, 8, 11], "MAEETOETATHK"],
    [4, [0, 4, 8, 1, 5, 9, 2, 6, 10, 3, 7, 11], "MTTOEAHAETEK"],
  ]) {
    const end = order.reduce(writeLetter, { ...firstRibbon, rows });
    assert.equal(end.count, 12);
    assert.equal(ribbonLayout(end).current, undefined);
    assert.equal(ribbonLayout(end).slots.map(cell => cell.letter).join(""), expected);
    assert.equal(writeLetter(end, 3), end);
  }
});

test("square windows always show five letters, including the requested coordinate", () => {
  for (let i = 0; i < 26; i++) {
    const window = squareWindow(i);
    assert.equal(window.length, 5);
    assert.ok(window.includes(i));
    assert.ok(window[0] >= 0 && window.at(-1) < 26);
    assert.equal(window.at(-1) - window[0], 4);
  }
});

test("Vigenère requires both coordinates even when another intersection shows the same letter", () => {
  const state = newSquare("SUN");
  const adjacent = { row: 17, column: 7 };
  const wrong = lookup(state, adjacent);
  assert.deepEqual(wrong, { ...state, miss: adjacent });
  const right = lookup(wrong, { row: 18, column: 6 });
  assert.equal(right.last, 0);
  assert.equal(right.cursor, 1);
  assert.equal(right.miss, null);
  assert.deepEqual(right.filled, [true, false, false, false, false, false]);
});

test("each key supports a start in the middle and review after all six cells are filled", () => {
  for (const keyword of keywords) {
    const trace = vigenereTrace(squareMessage, keyword);
    let state = { ...newSquare(keyword), cursor: 3 };
    for (const i of [3, 4, 5, 0, 1, 2]) {
      assert.equal(state.cursor, i);
      state = lookup(state, trace[i]);
      assert.equal(state.last, i);
    }
    assert.ok(state.filled.every(Boolean));
    assert.equal(lookup(state, trace[2]), state);
  }
});

test("rotor needs an input and a connected output before it can advance", () => {
  const advance = { type: "advance" };
  const input = { type: "input", letter: "A" };
  const right = { type: "output", letter: "C" };
  assert.equal(runMachine(firstMachine, right), firstMachine);
  assert.equal(runMachine(firstMachine, { ...input, letter: "Z" }), firstMachine);
  const pending = runMachine(firstMachine, input);
  const wrong = runMachine(pending, { type: "output", letter: "F" });
  assert.deepEqual(wrong, { ...pending, miss: "F" });
  assert.equal(runMachine(wrong, advance), wrong);
  assert.equal(runMachine(wrong, { ...input, letter: "B" }).signal.result, "A");
  const lit = runMachine(wrong, right);
  assert.equal(lit.lit, true);
  assert.equal(lit.miss, null);
  assert.equal(runMachine(lit, input), lit);
  const next = runMachine(lit, advance);
  assert.deepEqual(next, { ...firstMachine, history: [pending.signal] });
  assert.equal(runMachine(next, advance), next);
});

test("six manual turns keep the transcript and end one full rotation", () => {
  let state = firstMachine;
  for (const [turn, letter] of Array.from("CEBECF").entries()) {
    state = runMachine(state, { type: "input", letter: "A" });
    assert.equal(state.signal.turn, turn);
    state = runMachine(state, { type: "output", letter });
    state = runMachine(state, { type: "advance" });
    assert.equal(state.history.length, turn + 1);
  }
  assert.equal(state.history.map(item => item.result).join(""), "CEBECF");
  for (const letter of rotorLetters) assert.equal(runMachine(state, { type: "input", letter }), state);
});
