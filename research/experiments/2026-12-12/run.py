#!/usr/bin/env python3
"""Fresh local PostgreSQL sessions; print only selected group and evidence metadata."""
import argparse
import contextlib
import json
import os
from pathlib import Path
import socket
import socketserver
import subprocess
import tempfile
import threading

HRR = bytes.fromhex("cf21ad74e59a6111be1d8c021e65b891c2a211167abb8c5e079e09e2c8a8339c")
GROUPS = {0x001D: "X25519", 0x11EC: "X25519MLKEM768"}


def u16(b, p):
    if p + 2 > len(b):
        raise ValueError("truncated uint16")
    return int.from_bytes(b[p:p + 2], "big")


def final_share(data):
    handshakes = bytearray()
    while len(data) >= 5:
        kind, size = data[0], u16(data, 3)
        if len(data) < 5 + size:
            break
        if kind == 22:
            handshakes.extend(data[5:5 + size])
        data = data[5 + size:]
    p = 0
    while p + 4 <= len(handshakes):
        kind = handshakes[p]
        size = int.from_bytes(handshakes[p + 1:p + 4], "big")
        msg = handshakes[p + 4:p + 4 + size]
        p += 4 + size
        if kind != 2 or len(msg) != size or len(msg) < 40 or msg[2:34] == HRR:
            continue
        j = 38 + msg[34]  # legacy_version + random + session id + cipher + compression
        limit = j + 2 + u16(msg, j)
        j += 2
        if limit != len(msg):
            raise ValueError("incorrect ServerHello extension length")
        ext = {}
        while j < limit:
            tag, n = u16(msg, j), u16(msg, j + 2)
            j += 4
            if j + n > limit or tag in ext:
                raise ValueError("invalid ServerHello extension")
            ext[tag] = msg[j:j + n]
            j += n
        if ext.get(43) != b"\x03\x04" or 51 not in ext:
            return None
        share = ext[51]
        group, n = u16(share, 0), u16(share, 2)
        if n != len(share) - 4:
            raise ValueError("incorrect key_share length")
        return {"group_id": f"0x{group:04x}", "group": GROUPS.get(group, "unknown"), "length": n}
    return None


def copy_socket(src, dst):
    try:
        while data := src.recv(4096):
            dst.sendall(data)
    except OSError:
        pass
    finally:
        with contextlib.suppress(OSError):
            dst.shutdown(socket.SHUT_WR)


class Reader(socketserver.BaseRequestHandler):
    """Loopback TCP forwarding, not a TLS endpoint; retain no raw bytes on disk."""
    def handle(self):
        capture = bytearray()
        self.request.settimeout(10)
        with socket.create_connection(("127.0.0.1", self.server.backend), timeout=10) as upstream:
            t = threading.Thread(target=copy_socket, args=(self.request, upstream), daemon=True)
            t.start()
            try:
                while data := upstream.recv(4096):
                    if len(capture) < 8192:
                        capture.extend(data[:8192 - len(capture)])
                    self.request.sendall(data)
            except OSError:
                pass
            finally:
                with contextlib.suppress(OSError):
                    self.request.shutdown(socket.SHUT_WR)
                self.server.share = final_share(capture)
                self.server.done.set()
                t.join(timeout=1)


def run(cmd, **kwargs):
    return subprocess.run(cmd, text=True, capture_output=True, check=True, timeout=30, **kwargs)


def reserve_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def measure(psql, folder, backend, host, mode):
    with socketserver.TCPServer(("127.0.0.1", 0), Reader) as bridge:
        bridge.backend = backend
        bridge.done = threading.Event()
        bridge.share = None
        worker = threading.Thread(target=bridge.handle_request, daemon=True)
        worker.start()
        conninfo = (f"host={host} hostaddr=127.0.0.1 port={bridge.server_address[1]} dbname=postgres "
                    f"user=fixture sslmode={mode} sslnegotiation=direct gssencmode=disable "
                    f"sslrootcert={folder / 'ca.pem'} connect_timeout=5")
        env = {k: v for k, v in os.environ.items() if not k.startswith("PG")}
        env['LC_ALL'] = 'C'
        cli = subprocess.run([psql, "-XAt", "--no-password", "-v", "ON_ERROR_STOP=1",
                              "-d", conninfo, "-c",
                              "SELECT ssl,version,cipher,bits,42 FROM pg_stat_ssl WHERE pid=pg_backend_pid()"],
                             text=True, capture_output=True, timeout=20, env=env)
        if not bridge.done.wait(5):
            raise RuntimeError("bridge did not finish")
        worker.join(timeout=1)
    return {"sslmode": mode, "hostname": host, "final_serverhello_share": bridge.share,
            "sql_row": cli.stdout.strip() or None, "hostname_rejected":
                cli.returncode != 0 and "does not match host name" in cli.stderr,
            "exit": cli.returncode}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--bindir", type=Path, required=True)
    p.add_argument("--repeat", type=int, default=4)
    args = p.parse_args()
    if args.repeat < 1 or os.getuid() == 0:
        raise SystemExit("run as non-root and use --repeat >=1")
    bin_dir = args.bindir.resolve()
    with tempfile.TemporaryDirectory(prefix="pg-pq-") as work:
        root = Path(work)
        openssl = ["openssl", "req", "-new", "-newkey", "ec", "-pkeyopt",
                   "ec_paramgen_curve:P-256", "-noenc"]
        run(openssl + ["-x509", "-sha256", "-days", "2", "-subj", "/CN=Fixture CA",
                       "-addext", "basicConstraints=critical,CA:TRUE", "-keyout", "ca.key", "-out", "ca.pem"], cwd=root)
        run(openssl + ["-subj", "/CN=postgres.test", "-keyout", "server.key", "-out", "server.csr"], cwd=root)
        (root / "extensions").write_text("subjectAltName=DNS:postgres.test\nextendedKeyUsage=serverAuth\n")
        run(["openssl", "x509", "-req", "-in", "server.csr", "-CA", "ca.pem", "-CAkey", "ca.key",
             "-CAcreateserial", "-days", "2", "-sha256", "-extfile", "extensions", "-out", "server.pem"], cwd=root)
        (root / "server.key").chmod(0o600)
        data = root / "db"
        run([bin_dir / "initdb", "-D", data, "--username=fixture", "--no-locale", "--encoding=UTF8",
             "--auth-local=trust", "--auth-host=trust"])
        port = reserve_port()
        with (data / "postgresql.conf").open("a") as f:
            f.write(f"""
listen_addresses = '127.0.0.1'
port = {port}
unix_socket_directories = ''
ssl = on
ssl_cert_file = '{root / 'server.pem'}'
ssl_key_file = '{root / 'server.key'}'
ssl_min_protocol_version = 'TLSv1.3'
ssl_max_protocol_version = 'TLSv1.3'
ssl_tls13_ciphers = 'TLS_AES_128_GCM_SHA256'
""")
        for group in ("X25519", "X25519MLKEM768"):
            launch = [bin_dir / "pg_ctl", "-D", data, "-w"]
            try:
                run(launch + ["-l", root / "postgres.log", "-o", f"-c ssl_groups={group}", "start"])
            except subprocess.CalledProcessError as exc:
                log = root / "postgres.log"
                raise RuntimeError(log.read_text() if log.exists() else exc.stderr) from exc
            try:
                for mode, host in [("verify-full", "postgres.test"), ("verify-full", "other.test"),
                                   ("verify-ca", "other.test")]:
                    for i in range(1, args.repeat + 1):
                        row = measure(bin_dir / "psql", root, port, host, mode)
                        expected_len, expected_id = (32, "0x001d") if group == "X25519" else (1120, "0x11ec")
                        assert row["final_serverhello_share"] == {
                            "group_id": expected_id, "group": group, "length": expected_len}, row
                        if mode == "verify-full" and host == "other.test":
                            assert row["exit"] != 0 and row["hostname_rejected"] and row["sql_row"] is None, row
                        else:
                            assert row["exit"] == 0 and row["sql_row"] == "t|TLSv1.3|TLS_AES_128_GCM_SHA256|128|42", row
                        print(json.dumps(dict(configured_group=group, trial=i, **row), sort_keys=True))
            finally:
                run(launch + ["-m", "fast", "stop"])


if __name__ == "__main__":
    main()
