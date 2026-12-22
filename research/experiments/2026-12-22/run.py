import csv
from pathlib import Path
import subprocess
import sys
import tempfile

source = Path(__file__).with_name("probe.c").resolve()
kinds = ("P256", "MLDSA44")
key_args = {"P256": ["-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:P-256"],
            "MLDSA44": ["-newkey", "ML-DSA-44"]}
key_oid = {"P256": "1.2.840.10045.2.1", "MLDSA44": "2.16.840.1.101.3.4.3.17"}
sig_oid = {"P256": "1.2.840.10045.4.3.2", "MLDSA44": key_oid["MLDSA44"]}
cv_id = {"P256": "0x0403", "MLDSA44": "0x0904"}
writer = csv.writer(sys.stdout, lineterminator="\n")
writer.writerow(["cohort","root_key","leaf_key","name_case","serverhello_group","certificate_verify",
                 "verify_code","application_read","leaf_spki_oid","leaf_cert_signature_oid"])
with tempfile.TemporaryDirectory() as work:
    def run(*cmd):
        return subprocess.run(cmd, cwd=work, check=True, capture_output=True, text=True).stdout.strip()
    flags = run("pkg-config","--cflags","--libs","openssl").split()
    run("cc","-Wall","-Wextra","-Werror",str(source),*flags,"-o","probe")
    Path(work,"leaf.ext").write_text("basicConstraints=critical,CA:FALSE\n"
        "keyUsage=critical,digitalSignature\nextendedKeyUsage=serverAuth\nsubjectAltName=DNS:localhost\n")
    for i in range(1,6):
        for k in kinds:
            run("openssl","req","-new","-x509",*key_args[k],"-noenc","-days","1",
                "-subj",f"/CN=local {k} CA","-addext","basicConstraints=critical,CA:TRUE,pathlen:0",
                "-addext","keyUsage=critical,keyCertSign,cRLSign","-keyout",k+".root.key","-out",k+".root.pem")
            run("openssl","req","-new",*key_args[k],"-noenc","-subj","/CN=localhost",
                "-keyout",k+".leaf.key","-out",k+".csr")
        for root in kinds:
            for leaf in kinds:
                run("openssl","x509","-req","-in",leaf+".csr","-CA",root+".root.pem",
                    "-CAkey",root+".root.key","-set_serial",str(i*10 + 1 + kinds.index(leaf)),
                    "-days","1","-extfile","leaf.ext","-out","leaf.pem")
                for name in ("localhost","wrong.invalid"):
                    out = run("./probe",root+".root.pem","leaf.pem",leaf+".leaf.key",name).split(",")
                    expected = ["0x11ec",cv_id[leaf],"0","1",key_oid[leaf],sig_oid[root]] if name == "localhost" else ["0x11ec","na","62","0","na","na"]
                    if out != expected:
                        raise RuntimeError((i,root,leaf,name,out,expected))
                    writer.writerow([i,root,leaf,"match" if name == "localhost" else "mismatch",*out])
