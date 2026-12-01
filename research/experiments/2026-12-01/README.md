# Two independently terminated TLS 1.3 hops

On Linux, install a C compiler, pkg-config, and the CLI, development headers
and libraries for the same OpenSSL 3.5 release (observed: 3.5.9 on Debian 13
x86-64, GCC 14.2.0). Run from the repository root:

```sh
bash research/experiments/2026-12-01/run.sh
```

The script creates a temporary test CA and two different P-256 server keys and
certificates (edge.test, origin.test). It cleans up the temporary directory;
no secrets or exporter bytes are printed. It uses in-memory BIO pairs, no
external hosts and no TCP or HTTP. The names are used for verification only, not
routing. TLS 1.3, TLS_AES_128_GCM_SHA256 and ECDSA P-256/SHA-256 server
CertificateVerify are fixed; fresh contexts are used and tickets disabled.

For each row the frontend and upstream must match independent expectations.
Both ends of a successful TLS leg must agree on the negotiated group; the
client must verify the certificate, hostname and peer signing scheme. The
strict upstream negative requires OpenSSL's no-suitable-key-share reason;
the identity negative also verifies X509_V_ERR_HOSTNAME_MISMATCH.
Neither failure row sends application data. For four successful routes,
synthetic bytes traverse both legs and the caller receives an origin-generated
acknowledgment back. The RFC 9266 TLS exporter value is checked at both ends of
each successful leg, and compared across legs without printing raw output.

Two runs with newly generated certificates produced the same categorical
results in observed.txt. They do not establish production behavior,
performance, TLS interoperability between implementations, or universal
exporter uniqueness. For reproducibility, OpenSSL versions that spell group
names with different capitalization are accepted by the assertion.
