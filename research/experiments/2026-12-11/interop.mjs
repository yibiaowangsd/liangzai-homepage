import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { ml_kem512, ml_kem768, ml_kem1024 } from '@noble/post-quantum/ml-kem.js';

const packageJSON = import.meta.resolve('@noble/post-quantum/ml-kem.js');
assert.equal(JSON.parse(readFileSync(new URL('./package.json', packageJSON))).version, '0.7.1');
const hash = data => createHash('sha256').update(data).digest();
const toHex = bytes => Buffer.from(bytes).toString('hex');
const cases = [];
for (const [set, alg] of [[512, ml_kem512], [768, ml_kem768], [1024, ml_kem1024]]) {
  for (let i = 0; i < 24; i++) {
    const data = label => hash(`public-research-fixture/mlkem/${set}/${i}/${label}`);
    const seed = Buffer.concat([data('d'), data('z')]);
    const msg = data('m');
    const { publicKey: ek, secretKey: dk } = alg.keygen(seed);
    const { cipherText: ct, sharedSecret: ss } = alg.encapsulate(ek, msg);
    cases.push({ set, i, alg, ek, dk, ss, ct, query: { set, seed: toHex(seed), msg: toHex(msg), ct: toHex(ct) } });
  }
}
const worker = spawnSync(process.env.PYTHON || 'python3', [new URL('./oracle.py', import.meta.url).pathname],
  { input: cases.map(c => JSON.stringify(c.query)).join('\n') + '\n', encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
if (worker.error) throw worker.error;
assert.equal(worker.status, 0, worker.stderr);
const reference = worker.stdout.trim().split('\n').map(line => JSON.parse(line));
assert.equal(reference.length, cases.length);
for (let i = 0; i < cases.length; i++) {
  const c = cases[i], r = reference[i];
  const checks = {
    ek: toHex(c.ek) === r.ek,
    dk: toHex(c.dk) === r.dk,
    ciphertext: toHex(c.ct) === r.ct,
    encapsSecret: toHex(c.ss) === r.ss,
    jsToPython: toHex(c.ss) === r.recovered,
    pythonToJs: toHex(c.alg.decapsulate(Buffer.from(r.ct, 'hex'), c.dk)) === r.ss,
  };
  assert.ok(Object.values(checks).every(Boolean), JSON.stringify({ set: c.set, fixture: c.i, checks }));
  console.log(JSON.stringify({ set: c.set, fixture: c.i,
    lengths: { ek: c.ek.length, dk: c.dk.length, ciphertext: c.ct.length, secret: c.ss.length }, checks }));
}
