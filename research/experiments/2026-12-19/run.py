#!/usr/bin/env python3
"""OpenSSL loopback TLS 1.3 with an ML-DSA CA rollover, no external connections."""
import csv
import os
import re
import select
import socket
import subprocess as sp
import sys
import tempfile
from pathlib import Path

def run(*args):
    return sp.run(["openssl", *args], check=True, capture_output=True, timeout=15).stdout

def issue(stem, subject, issuer=None, serial=None, ext=None):
    run("genpkey", "-algorithm", "ML-DSA-44", "-out", stem+".key")
    if issuer is None:
        run("req", "-new", "-x509", "-key", stem+".key", "-subj", "/CN="+subject,
            "-days", "7", "-out", stem+".pem", "-addext", "basicConstraints=critical,CA:TRUE,pathlen:1",
            "-addext", "keyUsage=critical,keyCertSign,cRLSign")
        return
    run("req", "-new", "-key", stem+".key", "-subj", "/CN="+subject, "-out", stem+".csr")
    run("x509","-req","-in",stem+".csr","-CA",issuer+".pem","-CAkey",issuer+".key",
        "-set_serial",str(serial),"-days","6","-extfile",ext,"-out",stem+".pem")

def verify_bundle(bundle, leaf, kind):
    return run("verify", "-no-CApath","-no-CAstore","-CAfile",bundle,
               "-purpose",kind,"-verify_hostname","test.example",leaf+".pem")

def selected_group(trace):
    match = re.search(r"^<<< TLS 1\.3, Handshake \[length [0-9a-f]+\], ServerHello\n((?: +[0-9a-f ]+\n)+)", trace, re.M)
    assert match, "no ServerHello in client trace"
    hello = bytes.fromhex(match[1])
    assert hello[0] == 2 and int.from_bytes(hello[1:4],"big") == len(hello)-4
    i = 38
    i += 1 + hello[i] + 3
    assert i+2+int.from_bytes(hello[i:i+2],"big") == len(hello)
    i += 2
    while i < len(hello):
        ext_type = int.from_bytes(hello[i:i+2],"big")
        n = int.from_bytes(hello[i+2:i+4],"big")
        if ext_type == 51:
            field = hello[i+4:i+4+n]
            assert len(field) >= 4 and int.from_bytes(field[2:4],"big") == len(field)-4
            return int.from_bytes(field[:2],"big")
        i += 4+n
    raise AssertionError("no ServerHello key_share")

def matrix():
    Path("ca.ext").write_text("basicConstraints=critical,CA:TRUE,pathlen:0\nkeyUsage=critical,keyCertSign,cRLSign\nsubjectKeyIdentifier=hash\nauthorityKeyIdentifier=keyid\n")
    Path("leaf.ext").write_text("basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature\nextendedKeyUsage=serverAuth\nsubjectAltName=DNS:test.example\nauthorityKeyIdentifier=keyid\n")
    issue("root","Test Root")
    issue("a","Managed Intermediate","root",11,"ca.ext")
    issue("b","Managed Intermediate","root",12,"ca.ext")
    issue("leaf","test.example","b",13,"leaf.ext")
    for bundle, parts in {"old": ["root","a"],"new":["root","b"]}.items():
        Path(bundle+".pem").write_bytes(b"".join(Path(i+".pem").read_bytes() for i in parts))
    # Cached intermediate alone must not act as a replacement trust anchor.
    bad = sp.run(["openssl","verify","-no-CApath","-no-CAstore","-CAfile","b.pem","leaf.pem"],capture_output=True,timeout=15)
    assert bad.returncode != 0, bad.stdout
    assert b": OK" in verify_bundle("new.pem","leaf","sslserver")
    der = {i:len(run("x509","-in",i+".pem","-outform","DER")) for i in ["leaf","b"]}
    for group in ("X25519", "X25519MLKEM768"):
        cases = [
            ("in-band", "root", True, True, "test.example"),
            ("preprovisioned", "new", False, True, "test.example"),
            ("stale", "old", False, False, "test.example"),
            ("missing", "root", False, False, "test.example"),
            ("recover-in-band", "old", True, True, "test.example"),
            ("wrong-name", "new", False, False, "other.example"),
        ]
        for name,bundle,chain,expected,hostname in cases:
            with socket.socket() as sk:
                sk.bind(("127.0.0.1",0))
                addr = "127.0.0.1:"+str(sk.getsockname()[1])
            cmd = ["openssl","s_server","-accept",addr,"-cert","leaf.pem","-key","leaf.key",
                   "-tls1_3","-groups",group,"-num_tickets","0","-naccept","1","-www"]
            if chain: cmd += ["-cert_chain","b.pem"]
            with sp.Popen(["stdbuf","-oL",*cmd],stdout=sp.PIPE,stderr=sp.PIPE,bufsize=0) as server:
                try:
                    for _ in range(4):
                        assert select.select([server.stdout],[],[],5)[0], "server not ready"
                        if b"ACCEPT" in server.stdout.readline(): break
                    else: raise RuntimeError("missing ACCEPT")
                    proc = sp.run(["openssl","s_client","-connect",addr,"-tls1_3","-groups",group,
                                   "-no_ticket","-no-CAfile","-no-CApath","-no-CAstore",
                                   "-verifyCAfile",bundle+".pem","-verify_hostname",hostname,
                                   "-verify_return_error","-msg","-msgfile","trace.txt","-ign_eof"],
                                  input=b"GET / HTTP/1.0\r\n\r\n",capture_output=True,timeout=12)
                finally:
                    if server.poll() is None: server.terminate()
                    server.communicate(timeout=5)
            trace = Path("trace.txt").read_text()
            def length(label):
                m = re.search(r"^<<< TLS 1\.3, Handshake \[length ([0-9a-f]+)\], "+label+r"$",trace,re.M)
                return int(m.group(1),16) if m else 0
            ok=proc.returncode==0 and b"HTTP/1.0 200 ok" in proc.stdout and b"Verify return code: 0 (ok)" in proc.stdout
            err=re.search(rb"verify error:num=(\d+):([^\n]+)",proc.stderr)
            selected=selected_group(trace)
            assert selected=={"X25519":0x001D,"X25519MLKEM768":0x11EC}[group],(name,selected)
            cv=length("CertificateVerify")
            cert=length("Certificate")
            assert ok==expected,(name,proc.returncode,proc.stdout[-500:],proc.stderr[-500:])
            assert b"Reused," not in proc.stdout and length("NewSessionTicket")==0
            # 4-byte handshake header, 1-byte request context size, 3-byte list length, and 5-byte overhead per DER.
            assert cert==8+5+der["leaf"]+(5+der["b"] if chain else 0),(name,cert,der)
            if expected:
                assert cv>0 and b"New, TLSv1.3" in proc.stdout and b"Peer signature type: mldsa44" in proc.stdout,proc.stdout[-1000:]
            else:
                assert err and (int(err[1])==62 if name=="wrong-name" else int(err[1])==20),(name,proc.stderr)
            yield [group,f"0x{selected:04X}",name,bundle,int(chain),der["leaf"],der["b"],cert,cv,int(ok),0 if ok else int(err[1])]

if __name__=="__main__":
    os.umask(0o077)
    with tempfile.TemporaryDirectory() as d:
        os.chdir(d)
        rows=list(matrix())
    w=csv.writer(sys.stdout,lineterminator="\n")
    w.writerow("group serverhello_group case client_bundle intermediate_in_band leaf_der intermediate_der certificate_message client_observed_certificate_verify verified_http verify_code".split())
    w.writerows(rows)
