import assert from "node:assert/strict";
import test from "node:test";
import { readSelection, experimentLink, searchKey } from "../public/pqc-practice/lab-selection.js";

test("laboratory links round trip all 18 NIST suites without any experiment material", () => {
  for (const [family, levels] of Object.entries({
    mlkem: ["512", "768", "1024"],
    mldsa: ["44", "65", "87"],
    slhdsa: ["128f", "128s", "192f", "192s", "256f", "256s"],
  })) {
    for (const variant of levels) {
      for (const hash of family === "slhdsa" ? ["sha2", "shake"] : ["shake"]) {
        const path = experimentLink({ family, variant, hash, message: "private", privateKey: "secret" });
        const url = new URL(path, "https://example.test/");
        assert.equal(url.pathname, "/pqc-practice/index.html");
        assert.deepEqual([...url.searchParams.keys()], family === "slhdsa" ? ["algorithm","variant","hash"] : ["algorithm","variant"]);
        assert.deepEqual(readSelection(url.search), { family, variant, hash: family === "slhdsa" ? hash : "", candidate: false });
      }
    }
  }
});

test("candidate links preserve the parameter index, including zero", () => {
  for (const family of ["kem-01", "sign-01", "kex-02", "hash-11"]) {
    for (const variant of ["0", "2"]) {
      const path = experimentLink({ family, variant, hash: "shake" });
      assert.deepEqual(readSelection(new URL(path, "https://example.test/").search),
        { candidate: true, family, variant, hash: "" });
    }
  }
  assert.equal(readSelection("?algorithm=__proto__").family, "");
  assert.equal(readSelection("?algorithm=foo-01").family, "");
});

test("laboratory search handles pasted nonbreaking hyphens and fullwidth text", () => {
  assert.equal(searchKey("ML‑ＤＳＡ 65"), searchKey("mldsa-65"));
  assert.equal(searchKey("Aigis-Enc＋"), searchKey("aigisenc+"));
  assert.notEqual(searchKey("Aigis-Enc+"), searchKey("Aigis-Enc"));
});
