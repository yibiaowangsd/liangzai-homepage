"""Reference-side helper: deterministic FIPS internal functions of kyber-py 1.2.0."""
import json
import sys
from importlib.metadata import version

from kyber_py.ml_kem.default_parameters import ML_KEM_512, ML_KEM_768, ML_KEM_1024

assert version("kyber-py") == "1.2.0"
algorithms = {512: ML_KEM_512, 768: ML_KEM_768, 1024: ML_KEM_1024}
for line in sys.stdin:
    case = json.loads(line)
    alg = algorithms[case["set"]]
    seed, msg, ct = map(bytes.fromhex, (case["seed"], case["msg"], case["ct"]))
    ek, dk = alg._keygen_internal(seed[:32], seed[32:])
    ss, enc_ct = alg._encaps_internal(ek, msg)
    recovered = alg._decaps_internal(dk, ct)
    print(json.dumps(dict(ek=ek.hex(), dk=dk.hex(), ct=enc_ct.hex(),
                          ss=ss.hex(), recovered=recovered.hex())), flush=True)
