# TLS 1.3 post-handshake client identity

Run `sh run.sh` on Debian 13 x86-64 with OpenSSL 3.5.9 headers, libraries and CLI,
a C compiler, and pkg-config. The script creates ephemeral explicitly trusted test
certificates in a temporary directory and removes them on exit. No network listener,
real data or production credentials are used.

`trial-1.csv` through `trial-5.csv` are independent invocations of the script. Each
starts seven fresh TLS pairs. The identity flags combine a present peer certificate
and successful OpenSSL verification; CertificateVerify counts and Finished verify
that the expected credential exchange occurred. -1 means a PHA call did not apply
in initial mTLS. Zero PHA lengths mean the corresponding message was absent.
Callback lengths include handshake headers but exclude TLS records and transport.
The script checks the negotiated group on both endpoints, the PHA context echo and
exporter equality without outputting the bytes of either the context or the exporter.
The fixed test markers do not stand for protected application operations. ECDSA
sizes can vary with DER encoding. This is a functional local test, not a network,
interoperability, security proof, conformance or latency benchmark.
