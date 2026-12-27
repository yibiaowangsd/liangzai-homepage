import { dial, exchangeExample, rsaExample } from "./public-math.ts";

// A single cursor covers Alice's two walks, with a handoff between them.
// Before the handoff it is the number of multiplications already performed.
export function dialWalk(a: number, b: number, cursor: number) {
  const exchange = exchangeExample(a, b);
  const handed = cursor > a;
  const count = handed ? cursor - a - 1 : cursor;
  const marks = handed ? exchange.fromBob : exchange.left;
  const factor = handed ? exchange.B : dial.base;
  const current = marks[count];
  const product = current * factor;
  return {
    exchange, handed, count, factor, current, product,
    marks: marks.slice(0, count + 1),
    quotient: Math.floor(product / dial.modulus),
    next: count < a ? marks[count + 1] : undefined,
    done: handed && count === a,
  };
}

export type PowerAction = "square" | "multiply" | "send";
export type PowerState = {
  message: number;
  ciphertext: number | null;
  exponent: number;
  residue: number;
  product: number | null;
  factors: [number, number] | null;
};

export function startLetter(message: number): PowerState {
  if (!Number.isInteger(message) || message < 0 || message >= rsaExample.n) {
    throw new RangeError("消息应为 0 到 54 之间的整数");
  }
  return { message, ciphertext: null, exponent: 1, residue: message, product: null, factors: null };
}

// Only the two fixed classroom exponents are used. Each button corresponds
// to one multiplication of residues, so no large power is ever evaluated.
export function advanceLetter(state: PowerState, action: PowerAction): PowerState {
  const { message, ciphertext, exponent, residue } = state;
  const target = ciphertext === null ? rsaExample.e : rsaExample.d;
  if (action === "send") {
    if (ciphertext !== null || exponent !== rsaExample.e) return state;
    return { message, ciphertext: residue, exponent: 1, residue, product: null, factors: null };
  }
  const power = action === "square" ? exponent * 2 : exponent + 1;
  if (power > target) return state;
  const multiplier = action === "square" ? residue : ciphertext ?? message;
  const product = residue * multiplier;
  return { ...state, exponent: power, residue: product % rsaExample.n, product, factors: [residue, multiplier] };
}

// The workbench displays descending powers x³, x², x, 1 from left to right.
export const terms = ["x³", "x²", "x", "1"] as const;
export const classroomModulus = 17;

export function moveTerm(source: number, coefficient: number) {
  const folded = source === 0;
  return {
    column: folded ? 3 : source - 1,
    coefficient: folded ? (classroomModulus - coefficient) % classroomModulus : coefficient,
    folded,
  };
}

export function combineTerms(coefficients: number[]) {
  const shifted = [0, 0, 0, 0];
  coefficients.forEach((value, source) => {
    const term = moveTerm(source, value);
    shifted[term.column] = term.coefficient;
  });
  return {
    shifted,
    sum: shifted.map((value, index) => (value + coefficients[index]) % classroomModulus),
  };
}

export function polynomial(coefficients: number[]) {
  return coefficients.flatMap((value, index) => {
    if (value === 0) return [];
    if (index === 3) return [String(value)];
    return [(value === 1 ? "" : String(value)) + terms[index]];
  }).join(" + ") || "0";
}
