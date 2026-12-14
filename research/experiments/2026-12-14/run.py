"""Run only against a local ephemeral SMTP fixture. No email is sent."""
import json
import socket
import subprocess
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
H, C = "X25519MLKEM768", "X25519"


def command(*args, **kw):
    return subprocess.run(args, check=True, text=True, capture_output=True, **kw)


def line(reader, expected):
    observed = reader.readline(160)
    assert observed == expected, (observed, expected)


def trial(peer, cert, key, offer, policy, name):
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        listener.listen(1)
        with socket.create_connection(listener.getsockname(), timeout=6) as client:
            client.setblocking(True)
            remote, _ = listener.accept()
            with remote, client.makefile("rb", buffering=0) as cr, remote.makefile("rb", buffering=0) as sr:
                remote.sendall(b"220 mx.test ESMTP\r\n")
                line(cr, b"220 mx.test ESMTP\r\n")
                client.sendall(b"EHLO client.test\r\n")
                line(sr, b"EHLO client.test\r\n")
                remote.sendall(b"250-mx.test\r\n250 STARTTLS\r\n")
                line(cr, b"250-mx.test\r\n")
                line(cr, b"250 STARTTLS\r\n")
                client.sendall(b"STARTTLS\r\n")
                line(sr, b"STARTTLS\r\n")
                remote.sendall(b"220 Ready to start TLS\r\n")
                line(cr, b"220 Ready to start TLS\r\n")
                fd = remote.fileno()
                server = subprocess.Popen([peer, "server", str(fd), policy, cert, key],
                                          pass_fds=(fd,), stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
                try:
                    fd = client.fileno()
                    p = subprocess.run([peer, "client", str(fd), offer, cert, name], timeout=7,
                                       pass_fds=(fd,), capture_output=True, text=True)
                    sout, serr = server.communicate(timeout=7)
                finally:
                    if server.poll() is None:
                        server.kill()
                        server.communicate()
    lines = p.stdout.splitlines()
    vals = lambda prefix: [x.split()[1:] for x in lines if x.startswith(prefix + " ")]
    groups = vals("groups")
    shares = vals("shares")
    selected = vals("selected")
    result = dict(groups=groups, shares=shares, clienthello_bytes=[int(x[0]) for x in vals("ch")],
                  hrr=lines.count("hrr"), final_serverhello=lines.count("serverhello"),
                  selected=selected[0][0].lower() if selected else None, client_status=p.returncode,
                  server_status=server.returncode, smtp250="smtp250" in lines and "smtp250" in sout.splitlines(),
                  verify_error=int(vals("tls_failed")[0][0]) if vals("tls_failed") else None)
    assert result["groups"][0] == ["11ec", "001d"], result
    assert result["final_serverhello"] == 1, (result, p.stderr, serr)
    return result


def main():
    with tempfile.TemporaryDirectory(prefix="starttls-pq-") as tmp:
        d = Path(tmp)
        peer, cert, key = [str(d / name) for name in ("peer", "mx.pem", "mx.key")]
        command("cc", "-O2", "-Wall", "-Wextra", "-Werror", str(HERE / "peer.c"),
                "-o", peer, "-lssl", "-lcrypto")
        command("openssl", "req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:P-256",
                "-nodes", "-days", "2", "-subj", "/CN=mx.test", "-addext", "subjectAltName=DNS:mx.test",
                "-keyout", key, "-out", cert)
        offers = {"both": f"*{H}:*{C}", "classic_share": f"{H}:*{C}"}
        policies = {"hybrid_tier": f"{H}/{C}", "same_tier": f"{H}:{C}", "classic_only": C}
        rows = []
        for pn, po in policies.items():
            for on, of in offers.items():
                for i in range(1, 5):
                    r = trial(peer, cert, key, of, po, "mx.test")
                    wanted_hrr = int(pn == "hybrid_tier" and on == "classic_share")
                    wanted_hybrid = pn == "hybrid_tier" or (pn == "same_tier" and on == "both")
                    assert r["hrr"] == wanted_hrr and len(r["shares"]) == 1 + wanted_hrr
                    assert r["shares"][0] == (["11ec", "001d"] if on == "both" else ["001d"])
                    if wanted_hrr:
                        assert r["shares"][1] == ["11ec"]
                    assert r["selected"] == (H if wanted_hybrid else C).lower(), r
                    assert (r["client_status"], r["server_status"], r["smtp250"], r["verify_error"]) == (0, 0, True, None)
                    rows.append(dict(policy=pn, offer=on, hostname="correct", trial=i, **r))
        for on, of in offers.items():
            for i in range(1, 5):
                r = trial(peer, cert, key, of, policies["hybrid_tier"], "wrong.test")
                assert r["hrr"] == int(on == "classic_share"), r
                assert (r["client_status"], r["server_status"], r["smtp250"], r["verify_error"]) == (6, 6, False, 62), r
                rows.append(dict(policy="hybrid_tier", offer=on, hostname="wrong", trial=i, **r))
        short = {x["clienthello_bytes"][0] for x in rows if x["offer"] == "classic_share"}
        long = {x["clienthello_bytes"][0] for x in rows if x["offer"] == "both"}
        assert len(short) == len(long) == 1 and next(iter(long)) - next(iter(short)) == 1220
    for row in rows:
        print(json.dumps(row, sort_keys=True))


if __name__ == "__main__":
    main()
