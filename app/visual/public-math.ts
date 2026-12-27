// Fixed, small classroom examples only. The first mark on each dial is 1.
export const dial = { modulus: 11, base: 2, alice: [2, 3, 4], bob: [3, 4, 6] } as const;

function residues(base: number, exponent: number, modulus: number) {
  const marks = [1];
  for (let i = 0; i < exponent; i++) marks.push((marks[i] * base) % modulus);
  return marks;
}

export function exchangeExample(a: number, b: number) {
  if (!dial.alice.some(value => value === a) || !dial.bob.some(value => value === b)) {
    throw new RangeError("请选择余数盘提供的私数");
  }
  const left = residues(dial.base, a, dial.modulus);
  const right = residues(dial.base, b, dial.modulus);
  const A = left[left.length - 1], B = right[right.length - 1];
  const fromBob = residues(B, a, dial.modulus);
  const fromAlice = residues(A, b, dial.modulus);
  return {
    left, right, A, B, fromBob, fromAlice,
    aliceValue: fromBob[fromBob.length - 1],
    bobValue: fromAlice[fromAlice.length - 1],
  };
}

// A preselected pair of matching exponents for the example, with integer messages only.
export const rsaExample = { p: 5, q: 11, n: 55, phi: 40, e: 3, d: 27 } as const;

export function letterExample(message: number) {
  const { n, e, d } = rsaExample;
  if (!Number.isInteger(message) || message < 0 || message >= n) {
    throw new RangeError("消息须是 0 到 54 之间的整数");
  }
  const ciphertext = residues(message, e, n)[e];
  return { ciphertext, received: residues(ciphertext, d, n)[d] };
}

// FIPS 203, Table 3. All sizes in bytes. No cryptographic computation in the illustration.
export const kemSizes = {
  512: { ek: 800, dk: 1632, c: 768, K: 32 },
  768: { ek: 1184, dk: 2400, c: 1088, K: 32 },
  1024: { ek: 1568, dk: 3168, c: 1568, K: 32 },
} as const;
