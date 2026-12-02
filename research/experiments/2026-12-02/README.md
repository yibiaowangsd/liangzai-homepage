# Does an already running OpenSSH process adopt a new KEX allowlist on rekey?

Run `python3 research/experiments/2026-12-02/run.py` on an isolated Linux
test machine with Python, an OpenSSH client and a same-version server, and
permission to run sshd on loopback as a non-root user. This requires
working local public-key auth for the running OS account. Use a test
machine rather than changing login-account settings if that is not available.
Tested with Debian 13 x86-64, OpenSSH 10.0p2 Debian-7+deb13u4 (both ends),
OpenSSL 3.5.9, Python 3.12.16.

The script creates two sshd listeners on ephemeral TCP ports on 127.0.0.1
and uses new ED25519 keys and an explicit pinned known-hosts file in a
private temporary directory. It edits only its temporary client allowlist,
does not connect to an external host and disables SSH multiplexing, agent
access, password login and forwarding. No user configuration is loaded.
It shuts down the test processes and removes temporary files.

The live A connection stops at a simple application gate (READY), before
a bulk transfer. After replacing the client's test configuration, a new
ssh -G process must show B. The already running A process receives GO and
reads 512 KiB of zeros plus an application ACK; the script requires one or
more additional KEXes, all classical, and exactly one user authentication
overall. A fresh B connection to the same dual-capability server must use
hybrid KEX and return its distinct TCP tuple. A fresh B connection to the
classic-only listener must fail without application output. A further
fresh B connection receives the same bulk workload and rekeys in hybrid
mode while keeping a single user authentication. No timing or handshake
count is published as performance evidence.

Three executions with new temporary keys produced the same categorical
results in observed.txt. This is not a server reload, dynamic KEX
renegotiation with different live configuration, or ControlMaster test.
The test requires both negotiated-algorithm log lines and the expected
application result; it does not record wire captures or key material.
