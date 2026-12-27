import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { aesExample, binary, hex, mixFactors, shaExample, shiftSource, wordTerms, xorByte } from "../app/visual/block-math.ts";

const byteString = data => Array.from(data, x => hex(x)).join("");
const digestString = trace => trace.digest.map(x => hex(x, 8)).join("");

test("the paper tape rows show one eight-bit XOR operation in either direction", () => {
  assert.equal(binary(0x41), "01000001");
  assert.equal(binary(0xb6), "10110110");
  assert.equal(binary(xorByte(0x41, 0xb6)), "11110111");
  assert.equal(xorByte(0xf7, 0xb6), 0x41);
  for (const key of [0, 1, 0x55, 0xaa, 0xff]) {
    assert.equal(binary(xorByte(0x41, key)).length, 8);
    assert.equal(xorByte(xorByte(0x41, key), key), 0x41);
  }
});

test("FIPS 197 example retains the AES-128 intermediate states in column order", () => {
  const { plain, key, initial, rounds, cipher } = aesExample();
  assert.equal(byteString(plain), "00112233445566778899aabbccddeeff");
  assert.equal(byteString(key), "000102030405060708090a0b0c0d0e0f");
  assert.equal(byteString(initial), "00102030405060708090a0b0c0d0e0f0");
  assert.equal(rounds.length, 10);
  const first = rounds[0];
  assert.equal(byteString(first.sub), "63cab7040953d051cd60e0e7ba70e18c");
  assert.equal(byteString(first.shift), "6353e08c0960e104cd70b751bacad0e7");
  assert.equal(byteString(first.mix), "5f72641557f5bc92f7be3b291db9f91a");
  assert.equal(byteString(first.key), "d6aa74fdd2af72fadaa678f1d6ab76fe");
  assert.equal(byteString(first.output), "89d810e8855ace682d1843d8cb128fe4");
  assert.deepEqual([0, 1, 2, 3].map(shiftSource), [0, 5, 10, 15]);
  assert.deepEqual(mixFactors(0), [2, 3, 1, 1]);
  assert.deepEqual(mixFactors(3), [3, 1, 1, 2]);
  for (const [r, round] of rounds.entries()) {
    assert.deepEqual(round.input, r ? rounds[r - 1].output : initial);
    assert.equal(round.mix === null, r === 9);
    for (const [index, value] of round.output.entries()) {
      assert.equal(value, (round.mix ?? round.shift)[index] ^ round.key[index]);
    }
  }
  assert.equal(byteString(rounds[9].key), "13111d7fe3944a17f307a78b4d2b30c5");
  assert.equal(byteString(cipher), "69c4e0d86a7b0430d8cdb78070b4c55a");
});

test("SHA-256 of abc shows the length, expanded words, working variables and final digest", () => {
  const trace = shaExample("abc");
  assert.equal(trace.words.length, 64);
  assert.equal(trace.words[0], 0x61626380);
  assert.equal(trace.words[15], 24);
  assert.equal(trace.words[16], 0x61626380);
  assert.equal(trace.words[17], 0x000f0000);
  for (let t = 16; t < 64; t++) {
    assert.equal(wordTerms(trace.words, t).reduce((a, b) => a + b, 0) >>> 0, trace.words[t]);
  }
  assert.equal(trace.rounds.length, 64);
  assert.equal(trace.rounds[0].output[0], 0x5d6aebcd);
  assert.equal(trace.rounds[0].output[4], 0xfa2a4622);
  assert.equal(digestString(trace), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
});

test("single-block traces agree with Node SHA-256 for empty, UTF-8 and boundary inputs", () => {
  for (const text of ["", "中文", "A茶🍵", "x".repeat(32), "字".repeat(18) + "!"]) {
    const trace = shaExample(text);
    assert.equal(trace.padded[trace.bytes.length], 0x80);
    assert.equal(trace.words[15], Buffer.byteLength(text) * 8);
    assert.equal(digestString(trace), createHash("sha256").update(text).digest("hex"));
  }
  assert.throws(() => shaExample("x".repeat(56)), RangeError);
});
