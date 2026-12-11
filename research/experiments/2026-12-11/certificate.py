"""Replay the author's numeric certificate, compare with committed reference bytes."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys

PIN = "4acf73950cf4ca0d6055947e86bffa497bb01c20"
FILES = ["tails.log", "fourier.log", "assemble.log", "claims.log", "final.json"]
repo = Path(sys.argv[1]).resolve()
head = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=repo, text=True).strip()
assert head == PIN, head
subprocess.run([sys.executable, str(repo / "code/run_all.py")], check=True, stdout=sys.stderr)
comparison = {}
for file in FILES:
    path = "code/" + file
    original = subprocess.check_output(["git", "show", f"{PIN}:{path}"], cwd=repo)
    new = (repo / path).read_bytes()
    comparison[file] = {"identical": new == original, "sha256": hashlib.sha256(new).hexdigest()}
    assert comparison[file]["identical"], file
cert = json.loads((repo / "code/final.json").read_text())
print(json.dumps({
    "commit": head, "files": comparison,
    "certified_log2": {p: {k: row[k] for k in ("message_certified", "delta_certified")}
                       for p, row in cert.items()},
}, indent=2))
