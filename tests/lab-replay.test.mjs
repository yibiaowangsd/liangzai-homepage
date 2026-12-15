import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { ml_dsa44, ml_dsa65, ml_dsa87 } from '@noble/post-quantum/ml-dsa.js';
import { importCase, exportCase, messageBytes, summarize, IMPLEMENTATION, MAX_CASE } from '../public/pqc-practice/lab-replay.js';

// Use the shipped WASM modules with a second implementation as an independent verifier.
globalThis.self = {};
let reply;
globalThis.postMessage = result => { reply = structuredClone(result); };
await import('../public/pqc-practice/worker.js');

const binary = Uint8Array.of(0, 255, 13, 10, 128);
for (const [variant, impl] of Object.entries({ 44: ml_dsa44, 65: ml_dsa65, 87: ml_dsa87 })) {
  test('ML-DSA-' + variant + ' binary cases work across implementations in both directions', async () => {
    async function command(fields) {
      reply = null;
      await self.onmessage({ data: { family: 'mldsa', variant, hash: 'shake', library: 'nist', ...fields } });
      assert.equal(reply.type, 'result', reply.message);
      return reply.result;
    }
    const { publicKey, privateKey } = await command({ type: 'generate' });
    const { signature } = await command({ type: 'sign', privateKey, message: binary });
    const text = exportCase({ variant, message: binary, publicKey, signature, expectedValid: true, privateKey, ignored: 'never-copy' });
    assert.doesNotMatch(text, /privateKey|never-copy/);
    const data = importCase(text, variant);
    assert.deepEqual(data.message, binary);
    assert.equal(impl.verify(data.signature, data.message, data.publicKey), true);
    assert.equal((await command({ type: 'verify', ...data })).valid, true);
    const independent = impl.keygen();
    const signed = impl.sign(binary, independent.secretKey);
    const inputs = { variant, message: binary, publicKey: independent.publicKey, signature: signed, expectedValid: true };
    const valid = importCase(exportCase(inputs), variant);
    assert.equal((await command({ type: 'verify', ...valid })).valid, true);
    valid.message[0] ^= 1;
    const actual = await command({ type: 'verify', ...valid });
    assert.notEqual(actual.valid, valid.expectedValid, 'the declared result must not control verification');
    const negative = importCase(exportCase({ ...valid, expectedValid: actual.valid }), variant);
    assert.equal((await command({ type: 'verify', ...negative })).valid, false);
    assert.equal(negative.expectedValid, false);
  });
}

test('v1 cases reject extra, missing, repeated, malformed or mismatched fields', () => {
  const text = exportCase({ variant: '65', publicKey: new Uint8Array(1952), signature: new Uint8Array(3309), message: new Uint8Array(), expectedValid: false });
  assert.equal(importCase(text, '65').message.length, 0);
  assert.throws(() => importCase(text, '44'), /ML-DSA-65/);
  for (const patch of [
    { privateKey: 'no' }, { expectedValid: 'false' }, { expectedValid: undefined }, { mode: 'prehash' },
    { contextHex: 'ff' }, { messageHex: '0' }, { messageHex: 'XX' }, { messageHex: '00'.repeat(65537) },
    { publicKeyHex: '00' }, { signatureHex: [] }, { algorithm: 'ML-DSA-45' }, { schema: 'other' },
  ]) assert.throws(() => importCase(JSON.stringify({ ...JSON.parse(text), ...patch }), '65'));
  assert.throws(() => importCase(text.replace('{', '{"expectedValid":true,'), '65'));
  assert.throws(() => importCase('a'.repeat(MAX_CASE + 1), '65'));
});

test('raw bytes, UTF-8, fingerprints and pinned source version', async () => {
  assert.deepEqual(messageBytes('00 ff 0D 0A80', 'hex'), binary);
  assert.deepEqual(messageBytes('00 ff', 'text'), new TextEncoder().encode('00 ff'));
  assert.throws(() => messageBytes('中'.repeat(22000), 'text'));
  assert.equal(messageBytes('00'.repeat(65536), 'hex').length, 65536);
  assert.equal(summarize(binary), '5 B · ' + createHash('sha256').update(binary).digest('hex'));
  const commit = await readFile(new URL('../public/pqc-practice/PQMagic-UPSTREAM_COMMIT.txt', import.meta.url), 'utf8');
  assert.equal(IMPLEMENTATION, 'PQMagic@' + commit.trim());
});
