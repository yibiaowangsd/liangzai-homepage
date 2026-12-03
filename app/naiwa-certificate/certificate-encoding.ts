// Unwrap the issued certificate without re-encoding its signed ASN.1 data.
export function certificateDer(pem: string) {
  const base64 = pem.replace("-----BEGIN CERTIFICATE-----", "").replace("-----END CERTIFICATE-----", "").replace(/\s/g, "");
  return Uint8Array.from(atob(base64), character => character.charCodeAt(0));
}
