import test from "node:test";
import assert from "node:assert/strict";
import { dial, exchangeExample, letterExample, rsaExample, kemSizes } from "../app/visual/public-math.ts";
import { getSelection, selectionQuery } from "../app/pqc-arsenal/catalog.ts";

test("each DH dial starts at 1, shows intermediate residues and finishes at the same value", () => {
  const sample = exchangeExample(3, 4);
  assert.deepEqual(sample.left, [1, 2, 4, 8]);
  assert.deepEqual(sample.right, [1, 2, 4, 8, 5]);
  assert.deepEqual(sample.fromBob, [1, 5, 3, 4]);
  assert.deepEqual(sample.fromAlice, [1, 8, 9, 6, 4]);
  for (const a of dial.alice) for (const b of dial.bob) {
    const result = exchangeExample(a, b);
    assert.equal(result.aliceValue, result.bobValue);
    assert.equal(result.aliceValue, dial.base ** (a * b) % dial.modulus);
  }
  assert.throws(() => exchangeExample(-1, 3), RangeError);
});

test("the illustrated RSA key pair round-trips all allowed message integers", () => {
  const { p, q, n, phi, e, d } = rsaExample;
  assert.equal(n, p * q);
  assert.equal(phi, (p - 1) * (q - 1));
  assert.equal(e * d % phi, 1);
  assert.deepEqual(letterExample(7), { ciphertext: 13, received: 7 });
  for (let message = 0; message < n; message++) {
    const { ciphertext, received } = letterExample(message);
    assert.equal(ciphertext, message ** e % n);
    assert.equal(received, message);
  }
  for (const invalid of [-1, 1.5, n, NaN]) assert.throws(() => letterExample(invalid), RangeError);
});

test("ML-KEM sizes and lab parameter labels agree with the algorithm guide", () => {
  for (const [variant, sizes] of Object.entries(kemSizes)) {
    const selection = getSelection("ml-kem", variant);
    assert.equal(selectionQuery(selection), "algorithm=ml-kem&variant=" + variant);
    assert.equal(sizes.ek, selection.selected.publicKey);
    assert.equal(sizes.c, selection.selected.output);
    assert.equal(sizes.K, 32);
  }
  assert.deepEqual(Object.values(kemSizes).map(sizes => sizes.dk), [1632, 2400, 3168]);
});
