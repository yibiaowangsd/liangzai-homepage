export function randomSerial(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  // Generate a positive 16-byte serial with no leading DER padding.
  bytes[0] = (bytes[0] & 0x3f) | 0x40;
  return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
}
