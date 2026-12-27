import test from "node:test";
import assert from "node:assert/strict";
import { rotorTrace, rotorLetters, vigenereTrace, wiring, wrapRibbon } from "../app/visual/classical-math.ts";

test("the ribbon changes reading order while keeping the positions of every letter", () => {
  const message = "MEETATTHEOAK";
  const rows = wrapRibbon(message, 3);
  assert.deepEqual(rows.groups, ["MAE", "ETO", "ETA", "THK"]);
  assert.deepEqual(wrapRibbon(message, 4).groups, ["MTTO", "EAHA", "ETEK"]);
  for (const count of [3, 4]) {
    const { cells, turns, ciphertext } = wrapRibbon(message, count);
    assert.equal(turns * count, message.length);
    assert.equal(new Set(cells.map(cell => cell.stripIndex)).size, message.length);
    for (const cell of cells) {
      assert.equal(ciphertext[cell.stripIndex], cell.letter);
      assert.equal(message[cell.row * turns + cell.column], cell.letter);
    }
  }
  assert.throws(() => wrapRibbon("ABCDE", 2), RangeError);
});

test("the Vigenère square agrees with the published example and the three selectable keys", () => {
  for (const [text, key, expected] of [
    ["ATTACKATDAWN", "LEMON", "LXFOPVEFRNHR"],
    ["GARDEN", "SUN", "YUEVYA"], ["GARDEN", "KEY", "QEPNIL"], ["GARDEN", "INK", "ONBLRX"],
    ["ZAZ", "AB", "ZBZ"],
  ]) {
    const trace = vigenereTrace(text, key);
    assert.equal(trace.map(item => item.output).join(""), expected);
    for (const [i, item] of trace.entries()) {
      assert.equal(item.key, key[i % key.length]);
      assert.equal(item.sum, item.row + item.column);
      assert.equal(item.remainder, expected.charCodeAt(i) - 65);
    }
  }
  assert.throws(() => vigenereTrace("GARDEN", ""), RangeError);
  assert.throws(() => vigenereTrace("?", "SUN"), RangeError);
});

test("clockwise rotation carries both ends of each wire together", () => {
  assert.deepEqual([0, 1, 2].map(turn => rotorTrace("A", turn).result), ["C", "E", "B"]);
  assert.deepEqual([0, 1, 2].map(turn => rotorTrace("B", turn).result), ["A", "D", "F"]);
  for (let turn = 0; turn < 6; turn++) {
    const signals = Array.from(rotorLetters, letter => rotorTrace(letter, turn));
    assert.equal(new Set(signals.map(item => item.result)).size, wiring.length);
    for (const signal of signals) {
      assert.equal((signal.entry + turn) % 6, signal.input);
      assert.equal(wiring[signal.entry], signal.exit);
      assert.equal((signal.exit + turn) % 6, signal.output);
      assert.deepEqual(rotorTrace(signal.letter, turn + 6), signal);
    }
  }
  assert.throws(() => rotorTrace("G", 1), RangeError);
  assert.throws(() => rotorTrace("A", -1), RangeError);
});
