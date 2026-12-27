export const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export const mod = (n: number, m: number) => ((n % m) + m) % m;

// Follow a continuous turn across the break between Z and A.
export const turnDelta = (from: number, to: number) => mod(to - from + 13, 26) - 13;

export function shiftLetter(input: string, shift: number) {
  const start = letters.indexOf(input);
  const sum = start + shift;
  const end = mod(sum, 26);
  return { start, sum, end, output: letters[end] };
}

export type Point = [number, number];
export const cubic = (x: number) => x ** 3 - x + 1;

// The two inputs used in the lessons always have distinct x coordinates.
export function chord([x, y]: Point, [u, v]: Point) {
  const slope = (v - y) / (u - x);
  const intercept = y - slope * x;
  const x3 = slope ** 2 - x - u;
  const y3 = slope * x3 + intercept;
  return { slope, intercept, third: [x3, y3] as Point, result: [x3, -y3] as Point };
}

// For the finite grid, plot only points satisfying the displayed congruence.
export function onGrid(x: number, y: number, prime: number) {
  return mod(y * y - cubic(x), prime) === 0;
}

const algorithm = { name: "ECDSA", hash: "SHA-256" };
const bytesOf = (s: string) => new TextEncoder().encode(s);

export function hexBytes(buffer: ArrayBuffer, offset = 0, count = buffer.byteLength - offset) {
  return Array.from(new Uint8Array(buffer, offset, count), byte => byte.toString(16).padStart(2, "0")).join(" ");
}

export async function signMessage(message: string) {
  const { subtle } = globalThis.crypto;
  const pair = await subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"]);
  const bytes = bytesOf(message);
  const signature = await subtle.sign(algorithm, pair.privateKey, bytes);
  const publicBytes = await subtle.exportKey("raw", pair.publicKey);
  const digest = await subtle.digest("SHA-256", bytes);
  return { message, digest, signature, publicBytes, publicKey: pair.publicKey };
}

export async function checkMessage(letter: Awaited<ReturnType<typeof signMessage>>, received: string) {
  const { subtle } = globalThis.crypto;
  const bytes = bytesOf(received);
  const [verified, digest] = await Promise.all([
    subtle.verify(algorithm, letter.publicKey, letter.signature, bytes),
    subtle.digest("SHA-256", bytes),
  ]);
  return { verified, digest };
}

export async function signExample(message: string) {
  const signed = await signMessage(message);
  const { verified } = await checkMessage(signed, message);
  return {
    message, verified,
    key: hexBytes(signed.publicBytes, 0, 6), signature: hexBytes(signed.signature, 0, 6),
    size: signed.signature.byteLength,
  };
}

// Coefficients are ordered from the constant term up. In this miniature ring
// x⁴ = −1 and coefficients wrap modulo 17. It is only a picture of one operation.
export function multiplyByX([a, b, c, d]: number[]) {
  return [(17 - d) % 17, a, b, c];
}
