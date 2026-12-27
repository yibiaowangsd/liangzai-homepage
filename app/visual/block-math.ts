// Teaching traces for the diagrams only. All AES states are in column order.
export const hex = (n: number, width = 2) => (n >>> 0).toString(16).padStart(width, "0");
export const binary = (n: number) => n.toString(2).padStart(8, "0");
export const xorByte = (message: number, key: number) => (message ^ key) & 255;
const sequence = (size: number) => Array.from({ length: size }, (_, i) => i);

// FIPS 197, Table 4.
const sbox = (
  "637c777bf26b6fc53001672bfed7ab76" + "ca82c97dfa5947f0add4a2af9ca472c0" +
  "b7fd9326363ff7cc34a5e5f171d83115" + "04c723c31896059a071280e2eb27b275" +
  "09832c1a1b6e5aa0523bd6b329e32f84" + "53d100ed20fcb15b6acbbe394a4c58cf" +
  "d0efaafb434d338545f9027f503c9fa8" + "51a3408f929d38f5bcb6da2110fff3d2" +
  "cd0c13ec5f974417c4a77e3d645d1973" + "60814fdc222a908846eeb814de5e0bdb" +
  "e0323a0a4906245cc2d3ac629195e479" + "e7c8376d8dd54ea96c56f4ea657aae08" +
  "ba78252e1ca6b4c6e8dd741f4bbd8b8a" + "703eb5664803f60e613557b986c11d9e" +
  "e1f8981169d98e949b1e87e9ce5528df" + "8ca1890dbfe6426841992d0fb054bb16"
).match(/../g)!.map(pair => parseInt(pair, 16));

export const double = (x: number) => ((x << 1) ^ ((x & 128) ? 0x11b : 0));
export const mixFactors = (row: number) => sequence(4).map(i => [2, 3, 1, 1][(4 + i - row) % 4]);
export const shiftSource = (index: number) => (index + 4 * (index % 4)) % 16;

function mixColumn(bytes: number[], index: number) {
  const base = index - index % 4;
  return mixFactors(index % 4).reduce((out, factor, i) => {
    const x = bytes[base + i];
    return out ^ (factor === 1 ? x : factor === 2 ? double(x) : double(x) ^ x);
  }, 0);
}

function roundKey(previous: number[], rcon: number) {
  const key = previous.slice();
  for (let i = 0; i < 16; i++) {
    key[i] ^= i < 4 ? sbox[previous[12 + (i + 1) % 4]] : key[i - 4];
    if (i === 0) key[i] ^= rcon;
  }
  return key;
}

// AES-128 example from FIPS 197, Appendix C.1 (2001 edition).
export function aesExample() {
  const key = sequence(16);
  const plain = key.map(i => i * 17);
  const add = (bytes: number[], k: number[]) => bytes.map((v, i) => v ^ k[i]);
  const initial = add(plain, key);
  let nextKey = key, state = initial, rcon = 1;
  const rounds = sequence(10).map(i => {
    nextKey = roundKey(nextKey, rcon);
    rcon = double(rcon);
    const input = state;
    const sub = input.map(value => sbox[value]);
    const shift = sub.map((_, j) => sub[shiftSource(j)]);
    const mix = i === 9 ? null : shift.map((_, j) => mixColumn(shift, j));
    state = add(mix ?? shift, nextKey);
    return { input, sub, shift, mix, key: nextKey, output: state };
  });
  return { plain, key, initial, rounds, cipher: state };
}

// FIPS 180-4, sections 4.1.2, 4.2.2, 5.3.3 and 6.2.2.
const initialWords = [
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
  0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
];
const constants = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];
const rotate = (x: number, n: number) => (x >>> n) | (x << (32 - n));
const sum = (...terms: number[]) => terms.reduce((a, b) => a + b, 0) >>> 0;
const sigma0 = (v: number) => rotate(v, 7) ^ rotate(v, 18) ^ (v >>> 3);
const sigma1 = (v: number) => rotate(v, 17) ^ rotate(v, 19) ^ (v >>> 10);

export function wordTerms(words: number[], t: number) {
  return [words[t - 16], sigma0(words[t - 15]) >>> 0, words[t - 7], sigma1(words[t - 2]) >>> 0];
}

// The illustration deliberately limits the message to a single 512-bit block.
export function shaExample(text: string) {
  const bytes = new TextEncoder().encode(text);
  if (bytes.length > 55) throw new RangeError("单块演示最多容纳 55 个 UTF-8 字节");
  const padded = new Uint8Array(64);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(60, bytes.length * 8);
  const words = sequence(16).map(i => view.getUint32(4 * i));
  for (let t = 16; t < 64; t++) words.push(sum(...wordTerms(words, t)));

  let registers = initialWords;
  const rounds = constants.map((k, t) => {
    const input = registers;
    const [a, b, c, d, e, f, g, h] = input;
    const big0 = rotate(a, 2) ^ rotate(a, 13) ^ rotate(a, 22);
    const big1 = rotate(e, 6) ^ rotate(e, 11) ^ rotate(e, 25);
    const choose = (e & f) ^ (~e & g);
    const majority = (a & b) ^ (a & c) ^ (b & c);
    const t1 = sum(h, big1, choose, k, words[t]);
    const t2 = sum(big0, majority);
    registers = [sum(t1, t2), a, b, c, sum(d, t1), e, f, g];
    return { input, k, t1, t2, output: registers };
  });
  const digest = registers.map((v, i) => sum(v, initialWords[i]));
  return { bytes, padded, words, initialWords, rounds, registers, digest };
}
