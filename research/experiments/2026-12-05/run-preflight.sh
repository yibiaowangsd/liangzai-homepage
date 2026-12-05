#!/usr/bin/env bash
set -euo pipefail
umask 077
cd -- "$(dirname -- "$0")"
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
openssl req -new -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes \
  -subj /CN=loopback-test -addext subjectAltName=IP:127.0.0.1 -days 1 \
  -keyout "$tmp/key.pem" -out "$tmp/cert.pem" >"$tmp/key.log" 2>&1
openssl pkcs12 -export -inkey "$tmp/key.pem" -in "$tmp/cert.pem" \
  -out "$tmp/key.p12" -passout pass:synthetic-only
for runtime in "$@"; do
  for case in hybrid classic strict; do
    trace="$tmp/$runtime-$case.log"
    rc=0
    "$runtime/bin/java" -XX:+FlightRecorder -Djavax.net.debug=ssl:handshake Observe "$case" \
      "$tmp/key.p12" "$tmp/cert.pem" "$tmp/trace.jfr" 2>"$trace" || rc=$?
    if [ "$rc" != 0 ]; then tail -20 "$trace"; exit "$rc"; fi
    CASE_NAME="$case" TRACE_FILE="$trace" python3 - <<'PY'
import os, pathlib, re
text=pathlib.Path(os.environ['TRACE_FILE']).read_text(errors='replace')
from_case=os.environ['CASE_NAME']
m=list(re.finditer(r'Consuming ServerHello handshake message',text))
sections=[]
for h in m:
    tail=re.split(r'(?m)^javax\.net\.ssl\|', text[h.end():], maxsplit=1)[0]
    if '"key_share (51)"' not in tail: continue
    groups=re.findall(r'"named group"\s*:\s*"?([a-zA-Z0-9_-]+)"?',tail)
    if groups: sections.extend(groups)
if from_case=='strict':
    assert not sections, sections
else:
    assert [x.lower() for x in sections] == ['x25519mlkem768' if from_case=='hybrid' else 'x25519'], sections
print('consumed ServerHello groups:',sections)
PY
  done
done
