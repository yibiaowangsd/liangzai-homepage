import assert from "node:assert/strict";
import { createPrivateKey, createPublicKey, X509Certificate } from "node:crypto";
import { Worker as NodeWorker } from "node:worker_threads";
import test from "node:test";
import { verifyHolderSignature } from "../app/naiwa-certificate/read-certificate.ts";
import { LocalIssuers } from "../app/naiwa-certificate/local-pki.ts";
import { randomSerial } from "../app/naiwa-certificate/editions.ts";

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

test("Naiwa issues separate CA chains with a shared holder serial and session-scoped roots", async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "Worker");
  Object.defineProperty(globalThis, "Worker", { configurable: true, value: LabWorker });
  const session = new LocalIssuers();
  try {
    const serial = randomSerial();
    const classic = await session.issue("classic", "奶蛙", serial);
    const pq = await session.issue("pq", "奶蛙", serial);
    for (const result of [classic, pq]) {
      const leaf = new X509Certificate(result.certificatePem);
      const root = new X509Certificate(result.rootPem);
      const facts = result.facts;
      assert.equal(facts.subject, "奶蛙");
      assert.equal(facts.issuer, result.issuer);
      assert.equal(facts.serial, serial);
      assert.equal(facts.version, 3);
      assert.equal(facts.digitalSignature, true);
      assert.equal(facts.publicBytes, result.profile === "classic" ? 65 : 1952);
      assert.equal(Date.parse(facts.until), Date.parse(leaf.validTo));
      assert.ok(facts.signatureBytes > 0 && facts.tbsBytes > 0);
      assert.equal(await verifyHolderSignature(result.certificatePem, result.rootPem), true);
      const altered = Buffer.from(leaf.raw);
      altered[altered.length - 1] ^= 1;
      const invalidPem = `-----BEGIN CERTIFICATE-----\n${altered.toString("base64")}\n-----END CERTIFICATE-----`;
      assert.equal(await verifyHolderSignature(invalidPem, result.rootPem), false);
      assert.equal(root.ca, true);
      assert.equal(leaf.ca, false);
      assert.equal(leaf.subject, "CN=奶蛙");
      assert.equal(leaf.issuer, root.subject);
      assert.equal(BigInt("0x" + leaf.serialNumber), BigInt("0x" + serial));
      assert.ok(Date.parse(leaf.validTo) <= Date.parse(root.validTo));
      assert.match(result.privateKeyPem, /^-----BEGIN PRIVATE KEY-----/);
      // The repo also supports Node 22 builds linked with pre-ML-DSA OpenSSL.
      const [major, minor] = process.versions.openssl.split(".").map(Number);
      if (result.profile === "classic" || major > 3 || (major === 3 && minor >= 5)) {
        assert.ok(root.verify(root.publicKey));
        assert.ok(leaf.verify(root.publicKey));
        const spki = { format: "der", type: "spki" };
        assert.deepEqual(createPublicKey(createPrivateKey(result.privateKeyPem)).export(spki), leaf.publicKey.export(spki));
      }
      const another = await session.issue(result.profile, "第二位", randomSerial());
      assert.equal(another.rootPem, result.rootPem);
      assert.notEqual(another.privateKeyPem, result.privateKeyPem);
    }
    assert.notEqual(classic.rootPem, pq.rootPem);
  } finally {
    session.close();
    if (original) Object.defineProperty(globalThis, "Worker", original);
    else delete globalThis.Worker;
  }
});
