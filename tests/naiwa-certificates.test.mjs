import assert from "node:assert/strict";
import { createPrivateKey, createPublicKey, X509Certificate } from "node:crypto";
import { Worker as NodeWorker } from "node:worker_threads";
import test from "node:test";
import { readCertificate, verifyHolderSignature } from "../app/naiwa-certificate/read-certificate.ts";
import { prepareRequest } from "../app/naiwa-certificate/enrollment.ts";
import { NaiwaAuthority } from "../worker/naiwa-authority.ts";
import { pem, readCsr } from "../app/naiwa-certificate/csr.ts";
import { certificateDer } from "../app/naiwa-certificate/certificate-encoding.ts";
import { csrFields } from "../app/naiwa-certificate/csr-fields.ts";

// Relay the site's actual browser-worker messages to a Node thread in CI.
class LabWorker extends EventTarget {
  constructor(url) {
    super();
    assert.equal(url, "/pqc-practice/worker.js");
    const source = new URL("../public/pqc-practice/worker.js", import.meta.url).href;
    const bridge = `
      import { parentPort } from "node:worker_threads";
      globalThis.self = globalThis;
      globalThis.postMessage = data => parentPort.postMessage(data);
      await import(${JSON.stringify(source)});
      parentPort.on("message", data => self.onmessage({ data }));
    `;
    this.thread = new NodeWorker(new URL("data:text/javascript," + encodeURIComponent(bridge)));
    this.thread.on("message", data => this.dispatchEvent(new MessageEvent("message", { data })));
    this.thread.on("error", () => this.dispatchEvent(new Event("error")));
  }
  postMessage(data) { this.thread.postMessage(data); }
  terminate() { return this.thread.terminate(); }
}

test("a durable Naiwa CA accepts signed CSRs, issues both profiles, and supports repeat pickup", async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "Worker");
  Object.defineProperty(globalThis, "Worker", { configurable: true, value: LabWorker });
  const db = new Map();
  const tasks = [];
  const state = { storage: { get: async k => db.get(k), put: async (k,v) => { db.set(k,structuredClone(v)); },
    delete: async k => db.delete(k) }, waitUntil: p => tasks.push(p) };
  const api = "https://example.test/api/naiwa-ca";
  const post = (ca, csrs) => ca.fetch(new Request(api+"/requests", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({csrs}) }));
  const get = (ca, path) => ca.fetch(new Request(api+path));
  try {
    const ca = new NaiwaAuthority(state);
    const prepared = await Promise.all(["classic","pq"].map(p => prepareRequest(p,"奶蛙")));
    const csrs = prepared.map(r => r.csr);
    for (const csr of csrs) {
      const bytes = Buffer.from(csr.replace(/-----.+?-----|\s/g,""),"base64");
      bytes[bytes.length-1] ^= 1;
      assert.equal((await post(ca,[pem("CERTIFICATE REQUEST",Uint8Array.from(bytes).buffer)])).status,422);
    }
    assert.equal((await post(ca,[prepared[0].privateKeyPem])).status,400);
    assert.equal((await post(ca,[csrs[0],csrs[0]])).status,400);
    const upload = await post(ca,csrs);
    assert.equal(upload.status,202);
    const {id,status} = await upload.json();
    assert.equal(status,"accepted"); assert.match(id,/^[0-9a-f]{64}$/);
    const receipt = await (await get(ca,"/requests/"+id)).json();
    await Promise.all(tasks);
    assert.equal(receipt.status,"issued");
    assert.equal(receipt.certificates.length,2);
    assert.ok(!JSON.stringify(receipt).includes("PRIVATE KEY"));
    const fresh = new NaiwaAuthority(state);
    assert.deepEqual(await (await post(fresh,[...csrs].reverse())).json(),receipt);
    assert.deepEqual(await (await get(fresh,"/requests/"+id)).json(),receipt);
    for (const c of receipt.certificates) {
      const leaf = new X509Certificate(c.certificatePem), root = new X509Certificate(c.rootPem);
      assert.deepEqual(Buffer.from(certificateDer(c.certificatePem)), leaf.raw);
      assert.deepEqual(Buffer.from(certificateDer(c.rootPem)), root.raw);
      const f = readCertificate(c.certificatePem), rf = readCertificate(c.rootPem);
      assert.equal(f.subject,"奶蛙"); assert.equal(leaf.issuer,root.subject);
      assert.equal(f.version,3); assert.equal(f.ca,false);
      assert.equal(f.digitalSignature,true); assert.equal(f.aki,rf.ski); assert.equal(f.tbsOid,f.signatureOid);
      assert.equal(f.signatureHex.length,f.signatureBytes*2); assert.equal(f.publicBytes,c.profile === "classic"?65:1952);
      const request = prepared.find(p => p.profile === c.profile);
      const { info, subject, key, attributes, sig } = csrFields(readCsr(request.csr));
      assert.equal(subject.value, f.subject);
      assert.equal(key.hex, f.publicHex);
      assert.equal(attributes.value, "0 项");
      assert.equal(Number.parseInt(info.value), info.hex.length / 2);
      assert.equal(Number.parseInt(sig.value), sig.hex.length / 2);
      assert.notEqual(sig.hex, f.signatureHex);
      assert.equal(f.publicHex.length,f.publicBytes*2); assert.equal(root.ca,true); assert.equal(leaf.ca,false);
      assert.equal(await (await get(fresh,"/roots/"+c.profile)).text(),c.rootPem);
      assert.equal(await verifyHolderSignature(c.certificatePem,c.rootPem),true);
      const altered = Buffer.from(leaf.raw); altered[altered.length-1] ^= 1;
      assert.equal(await verifyHolderSignature(pem("CERTIFICATE",Uint8Array.from(altered).buffer),c.rootPem),false);
      const [major,minor] = process.versions.openssl.split(".").map(Number);
      if (c.profile === "classic" || major>3 || (major===3 && minor>=5)) {
        const opts = {format:"der",type:"spki"};
        assert.ok(root.verify(root.publicKey)); assert.ok(leaf.verify(root.publicKey));
        assert.deepEqual(createPublicKey(createPrivateKey(prepared.find(p=>p.profile===c.profile).privateKeyPem)).export(opts),leaf.publicKey.export(opts));
      }
      const second = await prepareRequest(c.profile,"第二位");
      const duplicate = await Promise.all([post(fresh,[second.csr]),post(fresh,[second.csr])]);
      const ids = await Promise.all(duplicate.map(r => r.json()));
      assert.equal(ids[0].id,ids[1].id);
      const another = await (await get(fresh,"/requests/"+ids[0].id)).json();
      assert.equal(another.certificates[0].rootPem,c.rootPem);
      assert.notEqual(another.certificates[0].certificatePem,c.certificatePem);
    }
    await Promise.all(tasks);
  } finally {
    if (original) Object.defineProperty(globalThis,"Worker",original); else delete globalThis.Worker;
  }
});
