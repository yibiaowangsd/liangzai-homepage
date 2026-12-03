import * as asn1 from "asn1js";
import { AlgorithmIdentifier, CertificationRequest, createCMSECDSASignature, PrivateKeyInfo, PublicKeyInfo } from "pkijs";
import { commonName, pem, signatureOid, validName } from "./csr.ts";
import { MlDsaWorker } from "./ml-dsa-worker.ts";
import type { Profile } from "./pki-types.ts";
type Key = {
  spki: PublicKeyInfo;
  signVerified: (message: ArrayBuffer) => Promise<ArrayBuffer>;
  privateDer: () => Promise<ArrayBuffer>;
  close: () => void;
};

async function classicKey(): Promise<Key> {
  const key = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const spki = new PublicKeyInfo({ schema: asn1.fromBER(await crypto.subtle.exportKey("spki", key.publicKey)).result });
  return {
    spki,
    async signVerified(message) {
      const alg = { name: "ECDSA", hash: "SHA-256" };
      const raw = await crypto.subtle.sign(alg, key.privateKey, message);
      if (!await crypto.subtle.verify(alg, key.publicKey, raw, message)) throw new Error("ECDSA 签名校验失败");
      return createCMSECDSASignature(raw);
    },
    privateDer: () => crypto.subtle.exportKey("pkcs8", key.privateKey),
    close() { /* Opaque WebCrypto keys are released with their last reference. */ },
  };
}

async function pqKey(runtime: MlDsaWorker): Promise<Key> {
  const { publicKey, privateKey } = await runtime.generate();
  const algorithm = new AlgorithmIdentifier({ algorithmId: signatureOid.pq });
  return {
    spki: new PublicKeyInfo({ algorithm, subjectPublicKey: new asn1.BitString({ valueHex: publicKey.buffer }) }),
    signVerified: message => runtime.signVerified(privateKey, publicKey, new Uint8Array(message)),
    async privateDer() {
      // RFC 9881: PQMagic returns the expanded key. The inner DER OCTET STRING
      // identifies the expandedKey CHOICE inside PKCS#8's privateKey field.
      const expanded = new asn1.OctetString({ valueHex: privateKey.buffer }).toBER();
      return new PrivateKeyInfo({ version: 0, privateKeyAlgorithm: algorithm,
        privateKey: new asn1.OctetString({ valueHex: expanded }) }).toSchema().toBER();
    },
    close() { privateKey.fill(0); },
  };
}


export async function prepareRequest(profile: Profile, name: string) {
  if (!validName(name)) throw new Error("请填写 1 至 20 个可见字符作为昵称。");
  const runtime = profile === "pq" ? new MlDsaWorker() : undefined;
  try {
    const key = await (runtime ? pqKey(runtime) : classicKey());
    try {
      const req = new CertificationRequest({ version: 0, subject: commonName(name), subjectPublicKeyInfo: key.spki,
        attributes: [], signatureAlgorithm: new AlgorithmIdentifier({ algorithmId: signatureOid[profile] }) });
      const tbs = req.toSchema(true).valueBlock.value[0].toBER();
      req.tbsView = new Uint8Array(tbs);
      req.signatureValue = new asn1.BitString({ valueHex: await key.signVerified(tbs) });
      const secret = await key.privateDer();
      try {
        return { profile, name, csr: pem("CERTIFICATE REQUEST", req.toSchema().toBER()), privateKeyPem: pem("PRIVATE KEY", secret) };
      } finally { new Uint8Array(secret).fill(0); }
    } finally { key.close(); }
  } finally { runtime?.close(); }
}
