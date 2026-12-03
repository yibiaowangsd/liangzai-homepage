import { BitString, ObjectIdentifier, OctetString, Utf8String } from "asn1js";
import { AuthorityKeyIdentifier, BasicConstraints, Certificate, type RelativeDistinguishedNames } from "pkijs";
import { MlDsaWorker } from "./ml-dsa-worker.ts";

const ecdsaSha256 = "1.2.840.10045.4.3.2";
const mlDsa65 = "2.16.840.1.101.3.4.3.18";
const algorithms: Record<string, string> = {
  [ecdsaSha256]: "ECDSA / SHA-256", [mlDsa65]: "ML-DSA-65", "1.2.840.10045.2.1": "EC",
};

function parse(pem: string) {
  const base64 = pem.replace("-----BEGIN CERTIFICATE-----", "").replace("-----END CERTIFICATE-----", "").replace(/\s/g, "");
  return Certificate.fromBER(Uint8Array.from(atob(base64), c => c.charCodeAt(0)));
}

function nameOf(dn: RelativeDistinguishedNames) {
  const cn = dn.typesAndValues.find(field => field.type === "2.5.4.3")?.value;
  return cn instanceof Utf8String ? cn.valueBlock.value : "未提供通用名";
}

export function readCertificate(pem: string) {
  const cert = parse(pem);
  const signature = cert.signatureValue.valueBlock.valueHexView;
  const key = cert.subjectPublicKeyInfo;
  const publicAlgorithm = key.algorithm.algorithmId;
  const ext = (oid: string) => cert.extensions?.find(e => e.extnID === oid);
  const ski = ext("2.5.29.14")?.parsedValue;
  const aki = ext("2.5.29.35")?.parsedValue;
  const bc = ext("2.5.29.19")?.parsedValue;
  const usage = cert.extensions?.find(extension => extension.extnID === "2.5.29.15")?.parsedValue;
  const oid = cert.signatureAlgorithm.algorithmId;
  const hex = (bytes: Uint8Array) => Array.from(bytes, n => n.toString(16).padStart(2, "0")).join("").toUpperCase();
  return {
    keyOid: publicAlgorithm, curve: key.algorithm.algorithmParams instanceof ObjectIdentifier ? key.algorithm.algorithmParams.getValue() : "",
    publicHex: hex(key.subjectPublicKey.valueBlock.valueHexView), tbsOid: cert.signature.algorithmId,
    signatureOid: oid, signatureHex: hex(signature), tbsHex: hex(cert.tbsView),
    ski: ski instanceof OctetString ? hex(ski.valueBlock.valueHexView) : "",
    aki: aki instanceof AuthorityKeyIdentifier && aki.keyIdentifier ? hex(aki.keyIdentifier.valueBlock.valueHexView) : "",
    ca: bc instanceof BasicConstraints ? bc.cA : undefined,
    critical: Object.fromEntries((cert.extensions || []).map(e => [e.extnID, e.critical])),
    version: cert.version + 1, subject: nameOf(cert.subject), issuer: nameOf(cert.issuer),
    serial: hex(cert.serialNumber.valueBlock.valueHexView),
    from: cert.notBefore.value.toISOString(), until: cert.notAfter.value.toISOString(),
    publicKey: algorithms[publicAlgorithm] || publicAlgorithm, publicBytes: key.subjectPublicKey.valueBlock.valueHexView.length,
    digitalSignature: usage instanceof BitString && !!(usage.valueBlock.valueHexView[0] & 0x80),
    algorithm: algorithms[oid] || oid, tbsBytes: cert.tbsView.length,
    signatureBytes: signature.length, signaturePrefix: hex(signature.subarray(0, 8)),
  };
}

// This lesson verifies the holder signature with the root supplied in the download.
// Trust anchors, validity policy and revocation belong to path validation.
export async function verifyHolderSignature(holderPem: string, rootPem: string, signal?: AbortSignal) {
  const leaf = parse(holderPem), root = parse(rootPem);
  signal?.throwIfAborted();
  if (!leaf.issuer.isEqual(root.subject) || !leaf.signature.isEqual(leaf.signatureAlgorithm)) return false;
  const oid = leaf.signatureAlgorithm.algorithmId;
  if (oid === ecdsaSha256 && root.subjectPublicKeyInfo.algorithm.algorithmId === "1.2.840.10045.2.1") return leaf.verify(root);
  if (oid !== mlDsa65 || root.subjectPublicKeyInfo.algorithm.algorithmId !== mlDsa65) return false;
  const worker = new MlDsaWorker();
  const close = () => worker.close();
  signal?.addEventListener("abort", close, { once: true });
  try {
    return await worker.verify(root.subjectPublicKeyInfo.subjectPublicKey.valueBlock.valueHexView, leaf.tbsView, leaf.signatureValue.valueBlock.valueHexView);
  } finally { signal?.removeEventListener("abort", close); close(); }
}
