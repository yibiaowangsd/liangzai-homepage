import { binary, hex, xorByte } from "./block-math.ts";

export const wrap = (value: number, count: number) => ((value % count) + count) % count;
export type Switch = 0 | 1 | null;

export function circuit(message: number, key: number, switches: Switch[]) {
  const top = binary(message);
  const bottom = binary(key);
  const target = binary(xorByte(message, key));
  const columns = switches.map((value, i) => ({
    x: Number(top[i]), y: Number(bottom[i]), value,
    valid: value === null ? null : Number(target[i]) === value,
  }));
  const correct = columns.filter(c => c.valid).length;
  const bits = switches.map(value => value ?? "·").join("");
  const byte = bits.includes("·") ? null : parseInt(bits, 2);
  return { columns, correct, bits, byte };
}

// The AES byte array is column-major. Row and column numbers start at zero.
export function rowCells(block: number[], row: number, turns: number) {
  return [0, 1, 2, 3].map(column => {
    const source = wrap(column + Math.round(turns), 4);
    return { source, column, byte: block[4 * source + row] };
  });
}

export function shiftedBlock(block: number[], turns: number[]) {
  const rows = turns.map((n, r) => rowCells(block, r, n));
  return block.map((_, i) => rows[i % 4][Math.floor(i / 4)].byte);
}

// SHA-256 Σ₀, FIPS 180-4 §4.1.2. The ring counts clockwise from the most significant bit.
export const stops = [2, 13, 22] as const;
export const right = (word: number, count: number) =>
  ((word >>> count) | (word << (32 - count))) >>> 0;

export function sigmaSheet(word: number, recorded: number[]) {
  const terms = stops.map(n => recorded.includes(n) ? right(word, n) : null);
  const sum = terms.includes(null) ? null : terms.reduce<number>((out, value) => out ^ (value ?? 0), 0) >>> 0;
  return { terms, sum };
}

export function nibble(value: number, column: number) {
  return parseInt(hex(value, 8)[column], 16).toString(2).padStart(4, "0");
}

export function ringPosition(x: number, y: number) {
  return wrap(Math.round(Math.atan2(x, -y) * 16 / Math.PI), 32);
}
