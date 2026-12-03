# Which hash does OpenSSL put into CMP certConf?

Run `python3 research/experiments/2026-12-03/run.py` with OpenSSL 3.5.9
including CMP, ML-DSA and SLH-DSA. Do not run Python with `-O`: assertions
are the checks. The program uses only the OpenSSL CLI and Python standard
library. Four temporary CA keys sign certificates for the same Ed25519
subject key. The client and the in-process mock server use a synthetic shared
password for CMP message protection. The mock returns a prefabricated
certificate; this is not a CA issuance-system integration test.

The program independently hashes the entire issued DER certificate, checks
it against the real certConf emitted by the client, and compares against
hashing TBSCertificate. It checks the recorded hash identifier, pvno for
explicit-hash flows, receipt of pkiconf and equality of the saved certificate.
No external service is contacted. The fixtures, DER messages and keys are
removed at exit. The summary preserves no keys, message bytes or hashes.

This verifies neither KEM proof of possession nor inter-vendor acceptance.
The small DER reader is only for these generated fixtures, never untrusted
input. See `observed.txt` for a run on Debian 13 x86-64.
