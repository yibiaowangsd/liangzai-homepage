"""Independent offline reconstruction on publicly specified normal inputs only."""
import json
import sys
from hashlib import sha256, sha3_256, shake_256
from pathlib import Path

from cryptography.hazmat.primitives.asymmetric.x25519 import (
    X25519PrivateKey, X25519PublicKey,
)
from kyber_py.ml_kem import ML_KEM_768


def main():
    cases = json.loads(Path(sys.argv[1]).read_text())
    if len(cases) != 3:
        raise ValueError("expected three Appendix C test vectors")
    label = bytes.fromhex("5c2e2f2f5e5c")
    for n, case in enumerate(cases, 1):
        v = {k: bytes.fromhex(value) for k, value in case.items()}
        expanded = shake_256(v["seed"]).digest(96)
        pk_m, sk_m = ML_KEM_768.key_derive(expanded[:64])
        sk_x = X25519PrivateKey.from_private_bytes(expanded[64:])
        temp_x = X25519PrivateKey.from_private_bytes(v["eseed"][32:])
        pk_x = sk_x.public_key().public_bytes_raw()
        ct_x = temp_x.public_key().public_bytes_raw()
        ss_m, ct_m = ML_KEM_768._encaps_internal(pk_m, v["eseed"][:32])
        ss_x = temp_x.exchange(sk_x.public_key())
        tls_ikm = ss_m + ss_x
        out = sha3_256(tls_ikm + ct_x + pk_x + label).digest()
        dec_m = ML_KEM_768.decaps(sk_m, v["ct"][:1088])
        dec_x = sk_x.exchange(X25519PublicKey.from_public_bytes(v["ct"][1088:]))
        checks = (
            pk_m + pk_x == v["pk"], ct_m + ct_x == v["ct"],
            out == v["ss"], len(tls_ikm) == 64,
            sha3_256(dec_m + dec_x + v["ct"][1088:] + pk_x + label).digest() == out,
            sha3_256(tls_ikm).digest() != out,
            sha3_256(label + tls_ikm + ct_x + pk_x).digest() != out,
            sha3_256(ss_x + ss_m + ct_x + pk_x + label).digest() != out,
            sha3_256(tls_ikm + ct_x + pk_x).digest() != out,
        )
        if not all(checks):
            raise RuntimeError(f"vector {n}: {checks}")
        print(f"vector={n} KAT=PASS")
        print(f"tls_ikm_sha256={sha256(tls_ikm).hexdigest()}")


if __name__ == "__main__":
    main()
