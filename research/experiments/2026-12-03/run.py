#!/usr/bin/env python3
"""Inspect certificate confirmations emitted by OpenSSL's local CMP mock flow."""
import hashlib
import platform
import subprocess
import tempfile
from pathlib import Path


def run(cwd, *args):
    return subprocess.run(["openssl", *args], cwd=cwd, check=True, capture_output=True)


def fields(data):
    """Decode just the definite-length, short-tag fields used by our fixtures."""
    i = 0
    result = []
    while i < len(data):
        start = i
        tag, size = data[i:i + 2]
        i += 2
        assert tag & 31 != 31
        if size & 128:
            n = size & 127
            assert 0 < n <= 4 and i + n <= len(data)
            size = int.from_bytes(data[i:i + n], "big")
            i += n
        assert i + size <= len(data)
        result.append((tag, data[i:i + size], data[start:i + size]))
        i += size
    return result


def one(data, tag):
    items = fields(data)
    assert len(items) == 1 and items[0][0] == tag
    return items[0][1]


def case(p, name, key_args, digest, oid):
    run(p, "req", "-x509", "-newkey", *key_args, "-noenc", "-subj", "/CN=FixtureCA",
        "-keyout", "ca.key", "-out", "ca.pem", "-days", "1")
    run(p, "x509", "-req", "-in", "ee.csr", "-CA", "ca.pem", "-CAkey", "ca.key",
        "-set_serial", "10", "-days", "1", "-out", "leaf.pem")
    run(p, "verify", "-CAfile", "ca.pem", "leaf.pem")
    r = run(p, "cmp", "-cmd", "ir", "-use_mock_srv", "-ref", "client",
            "-secret", "pass:test-fixture-only", "-srv_ref", "server",
            "-srv_secret", "pass:test-fixture-only", "-newkey", "ee.key",
            "-subject", "/CN=FixtureEE", "-recipient", "/CN=FixtureCA",
            "-rsp_cert", "leaf.pem", "-trusted", "ca.pem", "-certout", "enrolled.pem",
            "-reqout", "ir.der,cc.der", "-rspout", "ip.der,ack.der", "-verbosity", "6")
    assert b"received PKICONF" in (r.stdout + r.stderr)
    as_der = lambda arg: run(p, "x509", "-in", arg, "-outform", "DER").stdout
    cert = as_der("enrolled.pem")
    assert cert == as_der("leaf.pem")
    msg = fields(one((p / "cc.der").read_bytes(), 0x30))
    assert msg[0][0] == 0x30 and msg[1][0] == 0xb8
    hdr = fields(msg[0][1])
    assert hdr[0][0] == 2
    status = fields(one(one(msg[1][1], 0x30), 0x30))
    assert status[0][0] == 4 and status[1][:2] == (2, b"\x00")
    hash_alg = [v for t, v, _ in status if t == 0xa0]
    assert bool(hash_alg) == bool(oid)
    if oid:
        algo = fields(one(hash_alg[0], 0x30))
        assert algo[0][:2] == (6, bytes.fromhex(oid))
        assert hdr[0][1] == b"\x03"
    tbs = fields(one(cert, 0x30))[0][2]
    expected = hashlib.new(digest, cert).digest()
    assert status[0][1] == expected and status[0][1] != hashlib.new(digest, tbs).digest()
    print(f"{name} | pvno={int.from_bytes(hdr[0][1],'big')} | "
          f"hashAlg={'explicit ' + digest if oid else 'absent'} | "
          f"{len(expected)} bytes | full DER matches | TBS differs | PKICONF")


with tempfile.TemporaryDirectory(prefix="cmp-fixture-") as tmp:
    p = Path(tmp)
    print(run(p, "version").stdout.decode().strip())
    print(platform.platform(), "| Python", platform.python_version())
    run(p, "req", "-new", "-newkey", "ED25519", "-noenc", "-subj", "/CN=FixtureEE",
        "-keyout", "ee.key", "-out", "ee.csr")
    case(p, "ECDSA P-256 CA", ["EC", "-pkeyopt", "ec_paramgen_curve:P-256"], "sha256", None)
    case(p, "Ed25519 CA", ["ED25519"], "sha512", "608648016503040203")
    case(p, "ML-DSA-65 CA", ["ML-DSA-65"], "sha256", "608648016503040201")
    case(p, "SLH-DSA-SHA2-128s CA", ["SLH-DSA-SHA2-128s"], "sha256", "608648016503040201")
