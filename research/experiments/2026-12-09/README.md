# DTLS 1.3 hybrid handshakes under a datagram payload budget

OpenSSL 4.1.1 (2026-12-01), tagged source commit `e6d19b7ea82019f3b12f1dc6c291e4d7bda36e39`. Tested on Debian 13, Linux x86-64, GCC 14.2.0. This is a local functional measurement, not a network benchmark.

```sh
git clone --depth 1 --branch openssl-4.1.1 https://github.com/openssl/openssl.git
test "$(git -C openssl rev-parse HEAD)" = e6d19b7ea82019f3b12f1dc6c291e4d7bda36e39
(cd openssl && ./Configure no-shared no-tests no-docs && make -j8 build_sw)
bash run.sh ./openssl ./new-results
```

- Each of five trials creates a temporary self-signed server certificate/key for each family. The client trusts precisely that test certificate and verifies the DNS name. All generated credentials are deleted on exit; never import these fixtures into a real trust store.
- Both endpoints insist on DTLS 1.3, the named group under test, and TLS_AES_128_GCM_SHA256. The client verifies the reported peer signature type. The test disables certificate compression and tickets, does not configure a DTLS listener or cookie, and checks both endpoints complete and can exchange two one-byte application datagrams.
- Two in-process datagram BIO pairs implement a lossless relay. No socket, IP headers, external connection, record modification, intentional loss, or time measurement. The budget `mtu` applies to the DTLS bytes in a datagram, not to a link or IP packet.
- `ch_body` / `sh_body`: complete clear ClientHello / ServerHello handshake body lengths, without handshake or record headers. `*_parts` and `*_part_bytes`: actual fragment counts and ordered body lengths. The parser expects one in-order hello per side and asserts the observed fragments reconstruct its length.
- `c2s_*` / `s2c_*`: direction counts, bytes and largest datagram forwarded while driving the handshake to both endpoints' completion. These include DTLS framing and any acknowledgments already forwarded in that interval; they exclude the application datagrams and do not count anything emitted after the handshake drive ends. ECDSA DER lengths can vary; do not expect exact server byte equality across independently regenerated certificates.
- 16 cells per certificate (eight payload budgets, two groups), five trials, 160 completed handshakes. No statistical performance or production claim.
