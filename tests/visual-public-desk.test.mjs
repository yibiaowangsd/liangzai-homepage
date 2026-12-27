import test from "node:test";
import assert from "node:assert/strict";
import { dial, exchangeExample, letterExample } from "../app/visual/public-math.ts";
import { multiplyByX } from "../app/visual/lesson-math.ts";
import { dialWalk, startLetter, advanceLetter, combineTerms, moveTerm, polynomial } from "../app/visual/public-desk-math.ts";

test("the exchange pauses to hand off, then starts from 1 with the received base", () => {
  for (const a of dial.alice) for (const b of dial.bob) {
    const result = exchangeExample(a, b);
    for (let step = 0; step <= 2 * a + 1; step++) {
      const walk = dialWalk(a, b, step);
      assert.equal(walk.handed, step > a);
      assert.equal(walk.done, step === 2 * a + 1);
      assert.equal(walk.marks.length, walk.count + 1);
      assert.equal(walk.marks.at(-1), walk.current);
      if (step === a) assert.equal(walk.current, result.A);
      if (step === a + 1) {
        assert.equal(walk.current, 1);
        assert.equal(walk.factor, result.B);
      }
      if (walk.done) assert.equal(walk.current, result.bobValue);
      if (walk.count === a) assert.equal(walk.next, undefined);
      else assert.equal(walk.product, walk.quotient * 11 + walk.next);
    }
  }
});

test("a letter can be sent only at power 3, and actions cannot overshoot a target", () => {
  const first = startLetter(7);
  assert.equal(advanceLetter(first, "send"), first);
  const second = advanceLetter(first, "square");
  assert.equal(second.residue, 49);
  assert.equal(advanceLetter(second, "square"), second);
  const third = advanceLetter(second, "multiply");
  assert.equal(third.product, 343);
  assert.deepEqual(third.factors, [49, 7]);
  assert.equal(third.residue, 13);
  const sent = advanceLetter(third, "send");
  assert.equal(sent.ciphertext, 13);
  assert.equal(sent.exponent, 1);
  assert.equal(advanceLetter(sent, "send"), sent);
  for (const invalid of [-1, 55, 1.2]) assert.throws(() => startLetter(invalid), RangeError);
});

test("the square-and-multiply path and repeated multiplication deliver all 55 classroom messages", () => {
  for (let m = 0; m < 55; m++) {
    for (const path of [Array(26).fill("multiply"), ["square", "multiply", "square", "square", "multiply", "square", "multiply"]]) {
      let current = startLetter(m);
      for (const action of ["square", "multiply", "send", ...path]) current = advanceLetter(current, action);
      assert.equal(current.ciphertext, letterExample(m).ciphertext);
      assert.equal(current.exponent, 27);
      assert.equal(current.residue, m);
      assert.equal(advanceLetter(current, "multiply"), current);
    }
  }
});

test("multiplication by x folds only the x³ coefficient and addition reduces modulo 17", () => {
  assert.deepEqual(moveTerm(0, 5), { column: 3, coefficient: 12, folded: true });
  assert.deepEqual(moveTerm(0, 0), { column: 3, coefficient: 0, folded: true });
  assert.deepEqual(moveTerm(3, 9), { column: 2, coefficient: 9, folded: false });
  assert.deepEqual(combineTerms([5, 1, 3, 9]), { shifted: [1, 3, 9, 12], sum: [6, 4, 12, 4] });
  for (let i = 0; i < 17; i++) {
    const values = [i, 16 - i, 3, 14];
    const { shifted, sum } = combineTerms(values);
    assert.deepEqual(shifted, multiplyByX([...values].reverse()).reverse());
    assert.deepEqual(sum, [(i + 16 - i) % 17, (19 - i) % 17, 0, (31 - i) % 17]);
  }
  assert.equal(polynomial([0, 0, 0, 0]), "0");
  assert.equal(polynomial([1, 0, 1, 1]), "x³ + x + 1");
});
