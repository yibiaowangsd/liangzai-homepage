import test from "node:test";
import assert from "node:assert/strict";
import { aesExample, shaExample } from "../app/visual/block-math.ts";
import { circuit, nibble, right, ringPosition, rowCells, shiftedBlock, sigmaSheet, stops, wrap } from "../app/visual/blocks-desk-math.ts";

test("XOR contacts distinguish not set, incorrectly set and correct, including correct zeroes", () => {
  const switches = Array(8).fill(null);
  const read = () => circuit(0x41, 0xad, switches);
  assert.equal(read().byte, null);
  assert.equal(read().correct, 0);
  assert.equal(read().bits, "········");
  switches[7] = 1;
  assert.deepEqual(read().columns[7], { x: 1, y: 1, value: 1, valid: false });
  switches[7] = 0;
  assert.equal(read().correct, 1);
  assert.equal(read().bits, "·······0");
  assert.equal(read().byte, null);
  switches.splice(0, 8, 1, 1, 1, 0, 1, 1, 0, 0);
  assert.equal(read().correct, 8);
  assert.equal(read().byte, 0xec);
  assert.equal(circuit(0x41, 0x41, Array(8).fill(0)).byte, 0);
  assert.equal(circuit(0x41, 0x41, Array(8).fill(0)).correct, 8);
});

test("AES row tracks wrap in both directions and snap the dragged byte to the nearest column", () => {
  const block = aesExample().rounds[0].sub;
  assert.deepEqual(rowCells(block, 1, 0).map(c => c.byte), [0xca, 0x53, 0x60, 0x70]);
  assert.deepEqual(rowCells(block, 1, 0.49), rowCells(block, 1, 0));
  assert.deepEqual(rowCells(block, 1, 0.51), rowCells(block, 1, 1));
  assert.deepEqual(rowCells(block, 1, 1)[3], { column: 3, source: 0, byte: 0xca });
  assert.deepEqual(rowCells(block, 3, -1), rowCells(block, 3, 3));
  assert.deepEqual(rowCells(block, 2, -6), rowCells(block, 2, 2));
  assert.deepEqual(rowCells(block, 0, 4), rowCells(block, 0, 0));
});

test("each of the ten AES rounds reproduces the standard ShiftRows state", () => {
  const { rounds } = aesExample();
  for (const { sub, shift } of rounds) {
    assert.deepEqual(shiftedBlock(sub, [0, 1, 2, 3]), shift);
    assert.deepEqual(shiftedBlock(sub, [4, -3, 6, -1]), shift);
  }
  assert.deepEqual(shiftedBlock(rounds[0].sub, [0, 1, 2, 3]).slice(0, 4), [0x63, 0x53, 0xe0, 0x8c]);
});

test("SHA-256 dial ticks run clockwise from the top with a seamless wrap", () => {
  for (let i = 0; i < 32; i++) {
    const theta = i * Math.PI / 16;
    assert.equal(ringPosition(Math.sin(theta), -Math.cos(theta)), i);
    assert.equal(right(0x80000000, i), 2 ** (31 - i));
  }
  assert.equal(wrap(-1, 32), 31);
  assert.equal(right(0x12345678, 36), 0x81234567);
  assert.equal(right(0x12345678, -4), 0x23456781);
});

test("SHA-256 Σ₀ uses the three independent rotations of a and reproduces T₂", () => {
  const { rounds } = shaExample("abc");
  const original = rounds[0].input[0];
  const partial = sigmaSheet(original, [2, 2, 13]);
  assert.deepEqual(partial.terms, [0xda827999, 0x333b504f, null]);
  assert.equal(partial.sum, null);
  const result = sigmaSheet(original, [13, 22, 2]);
  assert.deepEqual(result.terms, [0xda827999, 0x333b504f, 0x27999da8]);
  assert.equal(result.sum, 0xce20b47e);
  assert.equal(nibble(result.sum, 0), "1100");
  assert.equal(nibble(result.sum, 7), "1110");
  for (const { input: [a, b, c], t2 } of rounds) {
    const { sum } = sigmaSheet(a, stops);
    const majority = (a & b) ^ (a & c) ^ (b & c);
    assert.equal((sum + majority) >>> 0, t2);
  }
});
