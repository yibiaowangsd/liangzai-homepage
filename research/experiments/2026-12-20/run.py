#!/usr/bin/env python3
"""OpenSSL loopback TLS 1.3 with independently compressed mTLS directions, no external connections."""
import csv
import os
import re
import select
import socket
import subprocess as sp
import sys
import tempfile
import zlib
from pathlib import Path

def run(*args):
    return sp.run(["openssl", *args], check=True, capture_output=True, timeout=15).stdout

def issue(stem, subject, issuer=None, serial=None, ext=None, alg="ML-DSA-44"):
    opts = ["-pkeyopt", "ec_paramgen_curve:P-256"] if alg == "EC" else []
    run("genpkey", "-algorithm", alg, *opts, "-out", stem+".key")
    if issuer is None:
        run("req", "-new", "-x509", "-key", stem+".key", "-subj", "/CN="+subject,
            "-days", "7", "-out", stem+".pem", "-addext", "basicConstraints=critical,CA:TRUE,pathlen:1",
            "-addext", "keyUsage=critical,keyCertSign,cRLSign")
        return
    run("req", "-new", "-key", stem+".key", "-subj", "/CN="+subject, "-out", stem+".csr")
    run("x509","-req","-in",stem+".csr","-CA",issuer+".pem","-CAkey",issuer+".key",
        "-set_serial",str(serial),"-days","6","-extfile",ext,"-out",stem+".pem")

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

def messages(trace, direction):
    blocks = re.finditer(
        r"^"+direction+r" TLS 1\.3, Handshake \[length ([0-9a-f]+)\], ([^\n]+)\n((?: +[0-9a-f ]+\n)+)",
        trace, re.M)
    for m in blocks:
        packet = bytes.fromhex(m[3])
        assert len(packet) == int(m[1],16) == 4+int.from_bytes(packet[1:4],"big")
        yield packet

def field(packets, types):
    items=[p for p in packets if p[0] in types]
    assert len(items)<=1
    return items[0] if items else b""

def offer(packet, start):
    assert start+2+int.from_bytes(packet[start:start+2],"big") == len(packet)
    i=start+2
    while i<len(packet):
        code=int.from_bytes(packet[i:i+2],"big")
        n=int.from_bytes(packet[i+2:i+4],"big")
        data=packet[i+4:i+4+n]
        if code==27:
            assert len(data)==n and data[0]==n-1 and data[0]%2==0
            return "|".join(str(int.from_bytes(data[j:j+2],"big")) for j in range(1,n,2))
        i+=4+n
    return "-"

def client_hello_offer(p):
    i=38
    i+=1+p[i]
    i+=2+int.from_bytes(p[i:i+2],"big")
    i+=1+p[i]
    return offer(p,i)

def cert_metadata(packet):
    if not packet:
        return "-",0,0
    if packet[0] == 11:
        return "plain",len(packet),len(packet)
    assert packet[0] == 25 and int.from_bytes(packet[9:12],"big")==len(packet)-12
    name={1:"zlib",2:"brotli",3:"zstd"}[int.from_bytes(packet[4:6],"big")]
    original=int.from_bytes(packet[6:9],"big")
    if name=="zlib": assert len(zlib.decompress(packet[12:]))==original
    return name,len(packet),4+original

def handshake(case, group):
    name, server_rx, client_rx, client_identity = case
    with socket.socket() as sk:
        sk.bind(("127.0.0.1",0))
        addr = "127.0.0.1:"+str(sk.getsockname()[1])
    base=["-tls1_3","-groups",group,"-no-CAfile","-no-CApath","-no-CAstore","-verifyCAfile","root.pem","-verify_return_error"]
    server=["openssl","s_server",*base,"-accept",addr,"-cert","server.pem","-key","server.key",
            "-cert_chain","issuer.pem","-num_tickets","0","-naccept","1","-www","-cert_comp","-Verify","3"]
    client=["openssl","s_client",*base,"-connect",addr,"-no_ticket","-verify_hostname","test.example",
            "-msg","-msgfile","trace.txt","-ign_eof"]
    if not server_rx: server += ["-no_rx_cert_comp"]
    if not client_rx: client += ["-no_rx_cert_comp"]
    if client_identity: client += ["-cert","client.pem","-key","client.key","-cert_chain","issuer.pem"]
    with sp.Popen(["stdbuf","-oL",*server],stdout=sp.PIPE,stderr=sp.PIPE,bufsize=0) as p:
        try:
            for _ in range(6):
                assert select.select([p.stdout],[],[],5)[0], "missing listen prompt"
                if b"ACCEPT" in p.stdout.readline(): break
            else: raise AssertionError("missing ACCEPT")
            q=sp.run(client,input=b"GET / HTTP/1.0\r\n\r\n",capture_output=True,timeout=15)
        finally:
            if p.poll() is None: p.terminate()
            _,stderr=p.communicate(timeout=5)
    trace=Path("trace.txt").read_text()
    sent=list(messages(trace,">>>"))
    received=list(messages(trace,"<<<"))
    group_id=selected_group(trace)
    assert group_id=={"X25519":0x001D,"X25519MLKEM768":0x11EC}[group]
    ch=client_hello_offer(field(sent,{1}))
    cr=field(received,{13})
    rq=offer(cr,5+cr[4])
    assert ("1" in ch.split("|"))==client_rx and ("1" in rq.split("|"))==server_rx
    server_cert=field(received,{11,25})
    s=cert_metadata(server_cert)
    offline=12+len(zlib.compress(server_cert[4:])) if s[0]=="plain" else 0
    c=cert_metadata(field(sent,{11,25}))
    scv=len(field(received,{15}))
    ccv=len(field(sent,{15}))
    ok=q.returncode==0 and b"HTTP/1.0 200 ok" in q.stdout and b"Verify return code: 0 (ok)" in q.stdout
    assert ok==client_identity,(name,q.stdout[-500:],q.stderr[-500:],stderr[-500:])
    assert s[0]!="-" and (client_rx or s[0]=="plain")
    if client_identity:
        assert c[0]!="-" and (server_rx or c[0]=="plain") and ccv>0 and scv>0
        assert b"CN=client.example" in stderr and b"verify return:1" in stderr
    else:
        packet=field(sent,{11})
        assert packet==b"\x0b\x00\x00\x04\x00\x00\x00\x00" and not ccv
        assert b"certificate required" in q.stderr or b"peer did not return a certificate" in stderr
    return [group,f"0x{group_id:04X}",name,*s,*c,scv,ccv,int(ok),ch,rq,offline]

def matrix():
    Path("ca.ext").write_text("basicConstraints=critical,CA:TRUE,pathlen:0\nkeyUsage=critical,keyCertSign,cRLSign\nsubjectKeyIdentifier=hash\nauthorityKeyIdentifier=keyid\n")
    leaf="basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature\nauthorityKeyIdentifier=keyid\n"
    Path("server.ext").write_text(leaf+"extendedKeyUsage=serverAuth\nsubjectAltName=DNS:test.example\n")
    Path("client.ext").write_text(leaf+"extendedKeyUsage=clientAuth\nsubjectAltName=DNS:client.example\n")
    for alg, group in (("EC","X25519"),("ML-DSA-44","X25519MLKEM768")):
        issue("root","Test Root",alg=alg)
        issue("issuer","Test Intermediate","root",11,"ca.ext",alg)
        issue("server","test.example","issuer",12,"server.ext",alg)
        issue("client","client.example","issuer",13,"client.ext",alg)
        cases=[("neither",False,False,True),("server-only",False,True,True),
               ("client-only",True,False,True),("both",True,True,True),("missing-client",True,True,False)]
        rows=[handshake(case,group) for case in cases]
        assert len({r[5] for r in rows})==1 and len({r[8] for r in rows[:4]})==1
        assert len({r[9] for r in rows})==1 or alg=="EC" # ECDSA DER size may vary
        assert len({r[10] for r in rows[:4]})==1 or alg=="EC"
        yield from ([alg,*row] for row in rows)

if __name__=="__main__":
    os.umask(0o077)
    with tempfile.TemporaryDirectory() as d:
        os.chdir(d)
        rows=list(matrix())
    w=csv.writer(sys.stdout,lineterminator="\n")
    w.writerow("keys group serverhello_group case server_format server_cert_bytes server_original_bytes client_format client_cert_bytes client_original_bytes server_cv_bytes client_cv_bytes verified_http clienthello_offer server_certrequest_offer server_plain_body_zlib_offline".split())
    w.writerows(rows)
