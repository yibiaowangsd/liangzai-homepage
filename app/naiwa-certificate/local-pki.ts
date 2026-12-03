import * as asn1 from "asn1js";
import {
  AlgorithmIdentifier, AttributeTypeAndValue, AuthorityKeyIdentifier, BasicConstraints,
  Certificate, createCMSECDSASignature, Extension, PrivateKeyInfo, PublicKeyInfo, RelativeDistinguishedNames, Time,
} from "pkijs";
import { readCertificate } from "./read-certificate.ts";
import { MlDsaWorker } from "./ml-dsa-worker.ts";
import type { Credential, Profile } from "./pki-types.ts";
import { randomSerial } from "./editions.ts";

const day = 86400000;
const signatureOid = { classic: "1.2.840.10045.4.3.2", pq: "2.16.840.1.101.3.4.3.18" };
type Key = {
  spki: PublicKeyInfo;
  signVerified: (message: ArrayBuffer) => Promise<ArrayBuffer>;
  privateDer: () => Promise<ArrayBuffer>;
  close: () => void;
};
type Authority = { key: Key; name: string; id: ArrayBuffer; pem: string; expires: number };

function pem(label: string, bytes: ArrayBuffer) {
  const b64 = btoa(String.fromCharCode(...new Uint8Array(bytes)));
  return `-----BEGIN ${label}-----\n${b64.match(/.{1,64}/g)!.join("\n")}\n-----END ${label}-----\n`;
}

async function classicKey(isCA: boolean): Promise<Key> {
  const key = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, !isCA, ["sign", "verify"]);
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

function commonName(value: string) {
  return new RelativeDistinguishedNames({ typesAndValues: [
    new AttributeTypeAndValue({ type: "2.5.4.3", value: new asn1.Utf8String({ value }) }),
  ] });
}

async function keyIdentifier(key: Key) {
  const raw = key.spki.subjectPublicKey.valueBlock.valueHexView;
  return (await crypto.subtle.digest("SHA-256", Uint8Array.from(raw))).slice(0, 20);
}

function time(ms: number) {
  const value = new Date(ms);
  return new Time({ value, type: value.getUTCFullYear() < 2050 ? 0 : 1 });
}

async function certificate(options: {
  profile: Profile; serial: string; subject: string; key: Key; subjectId: ArrayBuffer;
  issuer: Pick<Authority, "key" | "name" | "id">; isCA: boolean; expires: number;
}) {
  const { profile, serial, subject, key, subjectId, issuer, isCA, expires } = options;
  const signature = new AlgorithmIdentifier({ algorithmId: signatureOid[profile] });
  const extension = (oid: string, critical: boolean, der: ArrayBuffer) =>
    new Extension({ extnID: oid, critical, extnValue: der });
  const cert = new Certificate({
    version: 2, serialNumber: asn1.Integer.fromBigInt("0x" + serial),
    signature, signatureAlgorithm: signature,
    issuer: commonName(issuer.name), subject: commonName(subject), subjectPublicKeyInfo: key.spki,
    notBefore: time(Date.now() - 60000), notAfter: time(expires),
    extensions: [
      extension("2.5.29.19", true, new BasicConstraints(isCA ? { cA: true, pathLenConstraint: 0 } : {}).toSchema().toBER()),
      extension("2.5.29.15", true, new asn1.BitString({ unusedBits: isCA ? 2 : 7, valueHex: Uint8Array.of(isCA ? 4 : 128).buffer }).toBER()),
      extension("2.5.29.14", false, new asn1.OctetString({ valueHex: subjectId }).toBER()),
      extension("2.5.29.35", false, new AuthorityKeyIdentifier({ keyIdentifier: new asn1.OctetString({ valueHex: issuer.id }) }).toSchema().toBER()),
    ],
  });
  const tbs = cert.encodeTBS().toBER();
  cert.tbsView = new Uint8Array(tbs);
  cert.signatureValue = new asn1.BitString({ valueHex: await issuer.key.signVerified(tbs) });
  return pem("CERTIFICATE", cert.toSchema().toBER());
}

/** One private CA per profile and open issuing desk. Only holder keys are exported. */
export class LocalIssuers {
  private roots = new Map<Profile, Authority>();
  private runtime?: MlDsaWorker;
  private lifetime = new AbortController();

  private key(profile: Profile, isCA: boolean) {
    this.lifetime.signal.throwIfAborted();
    if (profile === "classic") return classicKey(isCA);
    this.runtime ??= new MlDsaWorker();
    return pqKey(this.runtime);
  }

  private async authority(profile: Profile): Promise<Authority> {
    const previous = this.roots.get(profile);
    if (previous && previous.expires > Date.now() + day) return previous;
    const key = await this.key(profile, true);
    try {
      const serial = randomSerial();
      const name = `Naiwa Local ${profile === "pq" ? "ML-DSA-65" : "P-256"} CA ${serial.slice(-8)}`;
      const id = await keyIdentifier(key);
      const expires = Date.now() + 365 * day;
      const issuer = { key, id, name };
      const root = { ...issuer, expires, pem: await certificate({ profile, serial, subject: name, key, subjectId: id, issuer, isCA: true, expires }) };
      this.lifetime.signal.throwIfAborted();
      previous?.key.close();
      this.roots.set(profile, root);
      return root;
    } catch (error) { key.close(); throw error; }
  }

  async issue(profile: Profile, subject: string, serial: string): Promise<Credential> {
    const issuer = await this.authority(profile);
    const key = await this.key(profile, false);
    try {
      const expires = Math.min(Date.now() + 30 * day, issuer.expires);
      const certificatePem = await certificate({ profile, serial, subject, key, subjectId: await keyIdentifier(key), issuer, isCA: false, expires });
      const secret = await key.privateDer();
      try {
        return { profile, facts: readCertificate(certificatePem), issuer: issuer.name, expires: new Date(expires).toISOString(), certificatePem, rootPem: issuer.pem, privateKeyPem: pem("PRIVATE KEY", secret) };
      } finally { new Uint8Array(secret).fill(0); }
    } finally { key.close(); }
  }

  close() {
    this.lifetime.abort();
    this.runtime?.close();
    this.roots.forEach(root => root.key.close());
    this.roots.clear();
  }
}
