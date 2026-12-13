"""Compare Table 4, tagged metadata, liboqs operations and a raw-byte model."""
import json
import re
import subprocess
import sys
import tempfile
import zlib
from pathlib import Path

PROFILE = {
    (1, 3): (156, 54, 128, 24256, 200), (1, 10): (540, 60, 128, 11041, 541),
    (3, 3): (228, 78, 192, 71884, 292), (3, 10): (820, 90, 192, 35454, 821),
    (5, 3): (306, 105, 256, 173660, 392), (5, 10): (1040, 110, 256, 63541, 1039),
}


def main():
    if len(sys.argv) != 3:
        raise SystemExit("usage: python3 run.py /absolute/path/to/probe <tagged-qruov.yml>")
    probe = Path(sys.argv[1]).resolve()
    yml = Path(sys.argv[2]).read_text()
    lengths = {}
    for name, block in re.findall(r"(?m)^- name: (QRUOV-\S+)\n([\s\S]*?)(?=^- name: |\Z)", yml):
        lengths[name] = tuple(int(re.search(rf"(?m)^  length-{field}: (\d+)$", block)[1])
                              for field in ("public-key", "signature"))
    counts = {q: sum(f"q{q}L" in name for name in lengths) for q in (127, 31, 7)}
    assert len(lengths) == 30 and counts == {127: 12, 31: 12, 7: 6}
    runs = []
    with tempfile.TemporaryDirectory(prefix="qruov-public-") as td:
        public_path = Path(td) / "fixture.pk"
        for (cat, ell), (v, m, salt, pk, sig) in PROFILE.items():
            coeff = m * (m // ell) * (m // ell + 1) // 2 * ell
            assert ((128 + 7 * coeff + 7) // 8, (7 * (v + m) + salt + 7) // 8) == (pk, sig)
            for expander in ("aes", "shake"):
                name = f"QRUOV-{cat}q127L{ell}-{expander}"
                assert lengths[name] == (pk, sig)
                for trial in range(1, 5):
                    raw, cap, actual = map(int, subprocess.check_output([probe, name, public_path], text=True).split())
                    public = public_path.read_bytes()
                    assert (raw, cap, actual, len(public)) == (pk, sig, sig, pk)
                    zipped = zlib.compress(public, level=9)
                    assert zlib.decompress(zipped) == public
                    runs.append(dict(id=name, trial=trial, pk=raw, sig=actual, zlib9=len(zipped),
                                     valid=True, different_message_rejected=True))
    model = []
    for cat in (1, 3, 5):
        a, b = PROFILE[cat, 3], PROFILE[cat, 10]
        gap, cost = a[3] - b[3], b[4] - a[4]
        model.append(dict(category=cat, cold=[a[3]+a[4], b[3]+b[4]],
                          last_l10_win=(gap-1)//cost, first_l3_win=gap//cost+1,
                          miss_tie=cost/gap))
    print(json.dumps(dict(zlib=zlib.ZLIB_RUNTIME_VERSION, metadata_counts=counts, runs=runs, model=model),
                     indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
