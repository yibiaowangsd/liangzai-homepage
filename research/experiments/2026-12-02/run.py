#!/usr/bin/env python3
"""Isolated OpenSSH rekey/policy experiment: 127.0.0.1 and throwaway keys only."""
import getpass
import os
from pathlib import Path
import re
import select
import shutil
import socket
import subprocess
import tempfile
import time

CLASSIC = "curve25519-sha256"
HYBRID = "mlkem768x25519-sha256"
ACK = "printf 'SSH-LAB-OK %s\\n' \"$SSH_CONNECTION\""


def call(args):
    return subprocess.run(args, check=False, text=True, capture_output=True, timeout=8)


def need(ok, hint, run=None):
    if not ok:
        raise RuntimeError(hint + ("\n" + run.stderr[-3500:] if run else ""))


def new_port():
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def main():
    exe = shutil.which("sshd") or "/usr/sbin/sshd"
    version = call(["ssh", "-V"])
    print("client:", version.stderr.strip())
    run_version = call([exe, "-V"])
    print("server:", (run_version.stdout + run_version.stderr).strip())
    user = getpass.getuser()
    with tempfile.TemporaryDirectory(prefix="pqssh-", dir="/tmp") as directory:
        root = Path(directory)
        os.chmod(root, 0o700)
        for name in ("host", "client"):
            p = call(["ssh-keygen", "-q", "-t", "ed25519", "-N", "", "-f", str(root / name)])
            need(p.returncode == 0, "keygen failed", p)
        daemons = []
        listeners = []
        known = root / "known"
        try:
            for number, allowed in enumerate((f"{HYBRID},{CLASSIC}", CLASSIC)):
                port = new_port()
                listeners.append(port)
                public_line = (root / "host.pub").read_text().split()[:2]
                with known.open("a") as k:
                    k.write(f"[127.0.0.1]:{port} {' '.join(public_line)}\n")
                config = root / f"sshd-{number}"
                config.write_text(f"""ListenAddress 127.0.0.1
Port {port}
HostKey {root}/host
PidFile {root}/pid-{number}
AuthorizedKeysFile {root}/client.pub
AllowUsers {user}
AuthenticationMethods publickey
PubkeyAuthentication yes
PasswordAuthentication no
KbdInteractiveAuthentication no
UsePAM no
AllowTcpForwarding no
AllowAgentForwarding no
X11Forwarding no
KexAlgorithms {allowed}
HostKeyAlgorithms ssh-ed25519
""")
                log = root / f"server-{number}.log"
                with log.open("w") as stream:
                    proc = subprocess.Popen([exe, "-D", "-e", "-f", str(config)], stdout=stream, stderr=stream)
                daemons.append(proc)
                for _ in range(100):
                    if proc.poll() is not None:
                        raise RuntimeError(log.read_text())
                    if "Server listening" in log.read_text():
                        break
                    time.sleep(0.03)
                else:
                    raise RuntimeError("sshd not ready")

            policy = root / "client.conf"

            def switch(kex):
                policy.write_text(f"""Host *
    KexAlgorithms {kex}
    ControlPath none
    ControlMaster no
    RekeyLimit 16K
""")

            def args(port):
                return ["ssh", "-F", str(policy), "-v", "-T", "-p", str(port),
                        "-o", "BatchMode=yes", "-o", "ConnectTimeout=3",
                        "-o", "StrictHostKeyChecking=yes", "-o", f"UserKnownHostsFile={known}",
                        "-o", "GlobalKnownHostsFile=/dev/null", "-o", "IdentitiesOnly=yes",
                        "-o", "IdentityAgent=none", "-o", f"IdentityFile={root}/client",
                        "-o", "HostKeyAlgorithms=ssh-ed25519", f"{user}@127.0.0.1"]

            def observations(log):
                return (re.findall(r"kex: algorithm: ([\w@.-]+)", log),
                        log.count('using "publickey"'), log.count("SSH2_MSG_NEWKEYS received"))

            dual, classic = listeners
            switch(CLASSIC)
            bulk = 512 * 1024
            remote = f"""printf 'READY %s\\n' "$SSH_CONNECTION"; read -r line &&
[ "$line" = 'GO' ] && head -c {bulk} /dev/zero && printf 'SSH-LAB-OK\\n'"""
            with (root / "active.log").open("w+") as logfile:
                active = subprocess.Popen(args(dual) + [remote], stdin=subprocess.PIPE,
                                          stdout=subprocess.PIPE, stderr=logfile)
                try:
                    need(bool(select.select([active.stdout], [], [], 8)[0]), "session not ready")
                    ready = active.stdout.readline().decode()
                    need(ready.startswith("READY 127.0.0.1 ") and
                         ready.strip().endswith(f" 127.0.0.1 {dual}"), "initial command not ready")
                    original = tuple(ready.strip().split()[1:])
                    logfile.seek(0)
                    kexes, auths, complete = observations(logfile.read())
                    need(kexes == [CLASSIC] and auths == 1 and complete == 1, "initial negotiation not classic")
                    print("1 initial policy A    | curve25519-sha256     | 1 user authentication | READY")

                    switch(HYBRID)
                    effective = call(["ssh", "-G", "-F", str(policy), f"{user}@127.0.0.1"])
                    need(f"kexalgorithms {HYBRID}" in effective.stdout.splitlines(),
                         "policy B not effective on new invocations", effective)
                    rest, _ = active.communicate(input=b"GO\n", timeout=8)
                    need(active.returncode == 0 and rest == b"\0" * bulk + b"SSH-LAB-OK\n",
                         "missing exact post-change payload or ACK")
                    logfile.seek(0)
                    kexes, auths, complete = observations(logfile.read())
                    need(len(kexes) >= 2 and set(kexes) == {CLASSIC} and auths == 1 and complete >= 2,
                         "expected all rekeys on the old session to remain classical")
                    print("2 existing + rekey    | curve25519-sha256     | no new user auth     | 524288 bytes + ACK")

                    fresh = call(args(dual) + [ACK])
                    need(fresh.returncode == 0 and observations(fresh.stderr) == ([HYBRID], 1, 1)
                         and "kex: host key algorithm: ssh-ed25519" in fresh.stderr, "new hybrid negotiation", fresh)
                    receipt = fresh.stdout.strip().split()
                    need(len(receipt) == 5 and receipt[0] == "SSH-LAB-OK" and
                         receipt[1] == receipt[3] == "127.0.0.1" and receipt[4] == str(dual) and
                         tuple(receipt[1:]) != original, "missing new TCP evidence", fresh)
                    print("3 fresh under B      | mlkem768x25519-sha256 | 1 user authentication | ACK")

                    failed = call(args(classic) + [ACK])
                    need(failed.returncode == 255 and "no matching key exchange method found" in failed.stderr
                         and not failed.stdout.strip(), "classical-only peer should be rejected", failed)
                    print("4 fresh B vs A-only  | no matching exchange  | no channel            | no ACK")
                    hybrid_bulk = subprocess.run(args(dual) + [remote], input=b"GO\n",
                                                 capture_output=True, timeout=8, check=False)
                    end = hybrid_bulk.stdout.partition(b"\n")[2]
                    hybrids, user_auths, hybrid_complete = observations(hybrid_bulk.stderr.decode())
                    need(hybrid_bulk.returncode == 0 and hybrid_bulk.stdout.startswith(b"READY 127.0.0.1 ")
                         and end == b"\0" * bulk + b"SSH-LAB-OK\n"
                         and len(hybrids) >= 2 and set(hybrids) == {HYBRID} and user_auths == 1
                         and hybrid_complete >= 2,
                         "expected hybrid rekeys but only one authentication")
                    print("5 fresh B + rekey    | mlkem768x25519-sha256 | no new user auth     | 524288 bytes + ACK")
                finally:
                    if active.poll() is None:
                        active.kill()
                        active.wait()
        finally:
            for child in daemons:
                child.terminate()
                try:
                    child.wait(timeout=2)
                except subprocess.TimeoutExpired:
                    child.kill()
                    child.wait()


if __name__ == "__main__":
    main()
