export const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export function shiftLetter(input: string, shift: number) {
  const start = letters.indexOf(input);
  const sum = start + shift;
  const end = sum % 26;
  return { start, sum, end, output: letters[end] };
}

export type Point = [number, number];
export const cubic = (x: number) => x ** 3 - x + 1;

// Both examples have distinct x coordinates and an integer third intersection.
export function chord([x, y]: Point, [u, v]: Point) {
  const slope = (v - y) / (u - x);
  const intercept = y - slope * x;
  const x3 = slope ** 2 - x - u;
  const y3 = slope * x3 + intercept;
  return { slope, intercept, third: [x3, y3] as Point, result: [x3, -y3] as Point };
}

export async function signExample(message: string) {
  const { subtle } = globalThis.crypto;
  const pair = await subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"]);
  const bytes = new TextEncoder().encode(message);
  const algorithm = { name: "ECDSA", hash: "SHA-256" };
  const signature = await subtle.sign(algorithm, pair.privateKey, bytes);
  const verified = await subtle.verify(algorithm, pair.publicKey, signature, bytes);
  const publicBytes = await subtle.exportKey("raw", pair.publicKey);
  const prefix = (buffer: ArrayBuffer) => Array.from(new Uint8Array(buffer, 0, 6),
    byte => byte.toString(16).padStart(2, "0")).join(" ");
  return { message, verified, key: prefix(publicBytes), signature: prefix(signature), size: signature.byteLength };
}

// Coefficients are ordered from the constant term up. In this miniature ring
// x⁴ = −1 and coefficients wrap modulo 17. It is only a picture of one operation.
export function multiplyByX([a, b, c, d]: number[]) {
  return [(17 - d) % 17, a, b, c];
}
