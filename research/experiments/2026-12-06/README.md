# TLS 1.3 session group provenance

Build the official OpenSSL 3.5.9 source tarball (verified SHA-256
`603f5602e2eef00d77fbd429d34dcd5822bb301757a1bc9cdb24c670f1eb859a`),
for example with `./config no-shared && make -j2`. Use its local default
provider and static archives. Run:

```sh
bash research/experiments/2026-12-06/run.sh /absolute/path/to/openssl-3.5.9
```

Observed with Debian 13 x86-64, GCC 14.2.0 and OpenSSL 3.5.9 (29 Sep
2026). The test uses an ephemeral ECDSA P-256 test certificate, host
verification, internal memory BIO pairs and one fixed TLS 1.3 cipher
suite. Each iteration issues three hybrid-origin tickets plus one
classical-origin control, then uses each ticket just once. The server
requests PSK-only in two fixture cases; the options are experimental
controls, not production configuration advice. No early application data
is sent. The fixture does not use a FIPS provider.

The client message callback parses complete, incoming final ServerHello
messages (including their extensions) and counts CertificateVerify.
This observation is distinct from the two getter calls but not an
independent network capture. Both endpoints must finish, agree on
resumption state and return the expected raw NID and named getter values;
a successful application byte in each direction is required. The
console records representative results and the exact iteration count.
There are no endpoints beyond this process and no retained certificates,
PSKs, keys, ticket contents, or raw traces.
