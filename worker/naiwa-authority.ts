import * as asn1 from "asn1js";
import { AlgorithmIdentifier, AuthorityKeyIdentifier, BasicConstraints, Certificate, createCMSECDSASignature, Extension, PublicKeyInfo, Time } from "pkijs";
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import { commonName, pem, readCsr, signatureOid } from "../app/naiwa-certificate/csr.ts";
import { randomSerial } from "../app/naiwa-certificate/editions.ts";
import type { Profile, Receipt } from "../app/naiwa-certificate/pki-types.ts";

const day = 86400000;
async function keyIdentifier(key: PublicKeyInfo) {
  const raw = key.subjectPublicKey.valueBlock.valueHexView;
  return (await crypto.subtle.digest("SHA-256", Uint8Array.from(raw))).slice(0, 20);
}

function time(ms: number) {
  const value = new Date(ms);
  return new Time({ value, type: value.getUTCFullYear() < 2050 ? 0 : 1 });
}

async function certificate(options: {
  profile: Profile; serial: string; subject: string; key: PublicKeyInfo; subjectId: ArrayBuffer;
  issuer: { name: string; id: ArrayBuffer; sign: (tbs: ArrayBuffer) => Promise<ArrayBuffer> }; isCA: boolean; expires: number;
}) {
  const { profile, serial, subject, key, subjectId, issuer, isCA, expires } = options;
  const signature = new AlgorithmIdentifier({ algorithmId: signatureOid[profile] });
  const extension = (oid: string, critical: boolean, der: ArrayBuffer) =>
    new Extension({ extnID: oid, critical, extnValue: der });
  const cert = new Certificate({
    version: 2, serialNumber: asn1.Integer.fromBigInt("0x" + serial),
    signature, signatureAlgorithm: signature,
    issuer: commonName(issuer.name), subject: commonName(subject), subjectPublicKeyInfo: key,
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
  cert.signatureValue = new asn1.BitString({ valueHex: await issuer.sign(tbs) });
  return pem("CERTIFICATE", cert.toSchema().toBER());
}

type Root = { name: string; id: ArrayBuffer; privateDer: ArrayBuffer; pem: string; expires: number };
type Storage = { get<T>(key: string): Promise<T | undefined>; put<T>(key: string, value: T): Promise<void>; delete(key: string): Promise<boolean> };
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

async function signer(profile: Profile, secret: ArrayBuffer) {
  if (profile === "pq") return async (tbs: ArrayBuffer) =>
    Uint8Array.from(ml_dsa65.sign(new Uint8Array(tbs), new Uint8Array(secret))).buffer;
  const key = await crypto.subtle.importKey("pkcs8", secret, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  return async (tbs: ArrayBuffer) => createCMSECDSASignature(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, tbs));
}

async function makeRoot(profile: Profile): Promise<Root> {
  let spki: PublicKeyInfo, privateDer: ArrayBuffer;
  if (profile === "pq") {
    const keys = ml_dsa65.keygen();
    privateDer = Uint8Array.from(keys.secretKey).buffer;
    keys.secretKey.fill(0);
    spki = new PublicKeyInfo({ algorithm: new AlgorithmIdentifier({ algorithmId: signatureOid.pq }),
      subjectPublicKey: new asn1.BitString({ valueHex: Uint8Array.from(keys.publicKey).buffer }) });
  } else {
    const keys = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    privateDer = await crypto.subtle.exportKey("pkcs8", keys.privateKey);
    spki = PublicKeyInfo.fromBER(await crypto.subtle.exportKey("spki", keys.publicKey));
  }
  const id = await keyIdentifier(spki);
  const name = 'Naiwa ' + (profile === "pq" ? "ML-DSA-65" : "P-256") + ' CA';
  const expires = Date.now() + 3650 * day;
  const rootPem = await certificate({ profile, serial: randomSerial(), subject: name, key: spki, subjectId: id,
    issuer: { name, id, sign: await signer(profile, privateDer) }, isCA: true, expires });
  return { name, id, privateDer, expires, pem: rootPem };
}

async function readBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let size = 0, text = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 32768) { await reader.cancel(); throw new Error("申请大小须在 32 KiB 以内。"); }
    text += decoder.decode(value, { stream: true });
  }
  return JSON.parse(text + decoder.decode());
}

async function checkProof({ req, profile }: ReturnType<typeof readCsr>) {
  try {
    return profile === "classic" ? await req.verify() : ml_dsa65.verify(
      req.signatureValue.valueBlock.valueHexView, req.tbsView, req.subjectPublicKeyInfo.subjectPublicKey.valueBlock.valueHexView);
  } catch { return false; }
}

export class NaiwaAuthority {
  private storage: Storage;
  private roots = new Map<Profile, Promise<Root>>();
  private signing = new Map<string, Promise<Receipt>>();

  private state: { storage: Storage; waitUntil(task: Promise<unknown>): void };
  constructor(state: { storage: Storage; waitUntil(task: Promise<unknown>): void }) { this.state = state; this.storage = state.storage; }

  private async root(profile: Profile): Promise<Root> {
    let pending = this.roots.get(profile);
    if (!pending) {
      pending = (async () => {
        const key = 'authority:' + profile;
        const saved = await this.storage.get<Root>(key);
        if (saved) return saved;
        const root = await makeRoot(profile);
        await this.storage.put(key, root);
        return root;
      })();
      this.roots.set(profile, pending);
    }
    try { return await pending; }
    catch (error) { this.roots.delete(profile); throw error; }
  }

  private async issue(id: string, requests: ReturnType<typeof readCsr>[]): Promise<Receipt> {
    const certificates: Receipt["certificates"] = [];
    for (const { profile, name, req } of requests) {
      const root = await this.root(profile);
      const expires = Math.min(Date.now() + 30 * day, root.expires);
      if (expires <= Date.now()) throw new Error("CA renewal required");
      const key = req.subjectPublicKeyInfo;
      const certificatePem = await certificate({ profile, serial: randomSerial(), subject: name, key, subjectId: await keyIdentifier(key),
        issuer: { name: root.name, id: root.id, sign: await signer(profile, root.privateDer) }, isCA: false, expires });
      certificates.push({ profile, rootPem: root.pem, certificatePem });
    }
    const receipt = { id, status: "issued" as const, issuedAt: new Date().toISOString(), certificates };
    await this.storage.put('receipt:' + id, receipt);
    await this.storage.delete('application:' + id);
    return receipt;
  }

  private complete(id: string, csrs: string[]) {
    let task = this.signing.get(id);
    if (!task) {
      task = (async () => (await this.storage.get<Receipt>('receipt:' + id)) ?? this.issue(id, csrs.map(readCsr)))()
        .finally(() => this.signing.delete(id));
      this.signing.set(id, task);
    }
    return task;
  }

  async fetch(request: Request): Promise<Response> {
    const path = new URL(request.url).pathname;
    const resource = /^\/api\/naiwa-ca\/requests\/([a-f0-9]{64})$/.exec(path);
    if (request.method === "GET" && resource) {
      const result = await this.storage.get<Receipt>('receipt:' + resource[1]);
      if (result) return json(result);
      const csrs = await this.storage.get<string[]>('application:' + resource[1]);
      if (!csrs) return json({ error: "未找到这份回执，请核对领取码。" }, 404);
      return json(await this.complete(resource[1], csrs));
    }
    if (request.method === "GET" && /^\/api\/naiwa-ca\/roots\/(classic|pq)$/.test(path)) {
      const root = await this.root(path.endsWith("/pq") ? "pq" : "classic");
      return new Response(root.pem, { headers: { "Content-Type": "application/x-pem-file", "Cache-Control": "public, max-age=3600" } });
    }
    if (request.method !== "POST" || path !== "/api/naiwa-ca/requests") return json({ error: "未找到此业务。" }, 404);
    if (request.headers.get("Content-Type")?.split(";")[0].trim() !== "application/json") return json({ error: "请发送 JSON 格式的申请。" }, 415);
    let requests: ReturnType<typeof readCsr>[];
    try {
      const body = await readBody(request);
      if (!body || Object.keys(body).length !== 1 || !Array.isArray(body.csrs) || body.csrs.length < 1 || body.csrs.length > 2)
        throw new Error("一次可提交一至两份 CSR。");
      requests = body.csrs.map(readCsr);
      requests.sort((a, b) => a.profile.localeCompare(b.profile));
      if (requests.length === 2 && (requests[0].profile === requests[1].profile || requests[0].name !== requests[1].name))
        throw new Error("双证书须使用同一昵称、两种不同算法。");
    } catch (error) {
      return json({ error: error instanceof Error && /[\u4e00-\u9fff]/.test(error.message) ? error.message : "无法解析 CSR，请检查申请文件。" }, 400);
    }
    const payload = requests.map(r => pem("CERTIFICATE REQUEST", r.der.buffer)).join("");
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(payload));
    const id = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, "0")).join("");
    const saved = await this.storage.get<Receipt>('receipt:' + id);
    if (saved) return json(saved);
    for (const r of requests) if (!await checkProof(r)) return json({ error: "CSR 签名校验失败。请用对应的持有人私钥重新生成申请。" }, 422);
    const csrs = requests.map(r => pem("CERTIFICATE REQUEST", r.der.buffer));
    await this.storage.put('application:' + id, csrs);
    this.state.waitUntil(this.complete(id, csrs).catch(() => { /* The durable application can be resumed on pickup. */ }));
    return json({ id, status: "accepted" }, 202);
  }
}
