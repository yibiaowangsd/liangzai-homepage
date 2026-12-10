# DTLS 1.3 cookie retry on UDP loopback

This is a functional interoperability measurement, not a live deployment, an attack test, or a performance benchmark. The only addresses are IPv4 loopback. Socket relay forwards client/server data without mutation, deliberate loss or throttling. The configured per-library MTU numbers are not a real path MTU and are recorded separately from observed UDP payload length.

Inputs:
- OpenSSL 4.1.1, official tag openssl-4.1.1, commit e6d19b7ea82019f3b12f1dc6c291e4d7bda36e39, configured with `./Configure linux-x86_64 no-shared no-tests no-docs`; compile with `make -j8`.
- wolfSSL 5.9.4, official [release archive](https://www.wolfssl.com/wolfssl-5.9.4.zip), SHA-256 `9cd0d69d208d025b16836c177658cc0deebc2a85c4b60898c9bc546bc6cbdf18`, corresponding tag v5.9.4-stable, commit 3c5eead44904df64e6a5a1f4ebdce377d35a849a. Unpack and run `./configure --enable-dtls --enable-dtls13 --enable-dtls-mtu --enable-curve25519 --enable-mlkem --disable-shared && make -j8`.
- Debian 13 x86-64, GCC 14.2.0, Python 3.12.16. No real trust anchors, private data or externally reachable server.

From this directory:

```sh
bash run.sh /path/to/openssl /path/to/wolfssl-5.9.4 > /tmp/dtls-cookie-trials.jsonl
```

Each row is one trial. The five committed JSONL files are one repeat each; concatenate them in filename order for the full observed matrix. Five repeats across two clients, one wolfSSL server, two forced groups and six configured budgets. Both peers must report DTLS 1.3 and the matching negotiated group, and exchange one-byte request/reply markers after the client's test trust and hostname checks. The server invokes its normal cookie and ClientHello fragmentation APIs. The relay reassembles clear Hello metadata only and checks equality of echoed cookies without writing bytes. It records group IDs and lengths, not actual keys, cookies, packets, timestamps, or certificate contents. Fragment counts are distinct offsets, not total packets including retransmission. A timeout is the harness observation window, not a wire alert, proof of the cause, or a measured probability. No comparison claims against untested reverse direction, other configurations, IPv6, or non-loopback PMTU.
