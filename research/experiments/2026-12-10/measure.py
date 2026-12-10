#!/usr/bin/env python3
"""Relay known-good DTLS sessions over IPv4 loopback without changing packets."""
import json, socket, subprocess, sys, time
from collections import defaultdict
from pathlib import Path
ROOT=Path(__file__).resolve().parent
HRR=bytes.fromhex("cf21ad74e59a6111be1d8c021e65b891c2a211167abb8c5e079e09e2c8a8339c")
def u(b): return int.from_bytes(b,'big')
def extensions(kind, b):
    p=34
    p+=1+b[p]
    if kind==1:
        p+=1+b[p] # legacy DTLS cookie field, distinct from extension 44
        p+=2+u(b[p:p+2])
        p+=1+b[p]
    else: p+=3
    end=p+2+u(b[p:p+2]);p+=2
    assert end==len(b),(p,end,len(b))
    ext={}
    while p<end:
        t,n=u(b[p:p+2]),u(b[p+2:p+4]);p+=4
        assert p+n<=end and t not in ext
        ext[t]=b[p:p+n];p+=n
    share=ext.get(51)
    if kind==1 and share:
        assert len(share)==2+u(share[:2])
        p=2; val=[]
        while p<len(share):
            n=u(share[p+2:p+4]);val.append([u(share[p:p+2]),n]);p+=4+n
        assert p==len(share)
    elif kind==1: val=None
    elif share is None: val=None
    else: val=[u(share[:2]), None if len(share)==2 else u(share[2:4])]
    return val, ext.get(44)
def audit(wire):
    seen=defaultdict(dict); sizes={}
    for direction,b in wire:
        p=0
        while p+13<=len(b) and b[p] in (20,21,22,25,26) and b[p+1]==0xfe:
            typ,epoch,n=b[p],u(b[p+3:p+5]),u(b[p+11:p+13]);p+=13
            data=b[p:p+n];p+=n
            if typ!=22 or epoch: continue
            pos=0
            while pos+12<=len(data):
                t=data[pos];total=u(data[pos+1:pos+4]);seq=u(data[pos+4:pos+6])
                off=u(data[pos+6:pos+9]);ln=u(data[pos+9:pos+12]);pos+=12
                f=data[pos:pos+ln];pos+=ln
                if t not in (1,2): continue
                assert off+ln<=total and len(f)==ln
                k=(direction,seq,t)
                assert k not in sizes or sizes[k]==total
                sizes[k]=total
                assert off not in seen[k] or seen[k][off]==f
                seen[k][off]=f
    result=[]; cookies={}
    for (d,seq,t),frags in seen.items():
        p=0; b=b''
        for off,f in sorted(frags.items()):
            if off!=p: break
            b+=f;p+=len(f)
        if p!=sizes[d,seq,t]: continue
        hrr=t==2 and b[2:34]==HRR
        share,cookie=extensions(t,b)
        desc='CH' if t==1 else ('HRR' if hrr else 'SH')
        if cookie is not None:
            assert len(cookie)==2+u(cookie[:2])
            cookies[desc]=cookie[2:]
        result.append(dict(kind=desc,seq=seq,body=p,fragment_lengths=[len(v) for _,v in sorted(frags.items())],share=share,cookie_bytes=len(cookie)-2 if cookie is not None else 0))
    return result, bool(cookies.get('HRR') and cookies.get('CH')==cookies['HRR'])
def sock():
    s=socket.socket(socket.AF_INET,socket.SOCK_DGRAM)
    s.bind(('127.0.0.1',0));return s
def run(client,server,mtu,group,i):
    with sock() as relay, sock() as c, sock() as s:
        relay.settimeout(.035)
        addr={'C':c.getsockname(),'S':s.getsockname()}
        port=relay.getsockname()[1]; c.close();s.close()
        ps={}
        try:
            for role,impl in [('S',server),('C',client)]:
                ps[role]=subprocess.Popen([str(ROOT/(impl+'-peer')), 'server' if role=='S' else 'client',
                    str(addr[role][1]),str(port),str(mtu),group,'cert.pem','key.pem'],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
                if role=='S':time.sleep(.06)
            end=time.monotonic()+5; wire=[]
            while time.monotonic()<end and any(p.poll() is None for p in ps.values()):
                try: b,origin=relay.recvfrom(65536)
                except TimeoutError: continue
                d='C' if origin==addr['C'] else 'S' if origin==addr['S'] else None
                if d is None: continue
                wire.append((d,b));relay.sendto(b,addr['S' if d=='C' else 'C'])
            msgs,cookie_echo=audit(wire)
            outcomes={}
            for role,p in ps.items():
                timedout=p.poll() is None
                if timedout:p.kill()
                out,err=p.communicate()
                outcomes[role]=dict(returncode=p.returncode,timeout=timedout,summary=out.decode().strip(),error=err.decode().strip())
            return dict(client=client,server=server,configured_budget=mtu,group=group,trial=i,
                ok=all(x['returncode']==0 and ('group='+('x25519mlkem768' if group=='hybrid' else 'x25519')+' ') in x['summary'].lower() for x in outcomes.values()) and any(m['kind']=='SH' and m['share'][0]==(4588 if group=='hybrid' else 29) for m in msgs),cookie_echo=cookie_echo,hellos=msgs,
                max_udp_payload=max([len(b) for _,b in wire],default=0),outcomes=outcomes)
        finally:
            for p in ps.values():
                if p.poll() is None:p.kill();p.communicate()
if __name__=='__main__':
    if len(sys.argv)==5:
        print(json.dumps(run(sys.argv[1],sys.argv[2],int(sys.argv[3]),sys.argv[4],1)))
    else:
        for i in range(1,6):
            for c in ('ossl','wolf'):
                for s in ('wolf',):
                    for mtu in (1232,1400,1452,1473,1474,1500):
                        for group in ('classic','hybrid'):
                            print(json.dumps(run(c,s,mtu,group,i)),flush=True)
