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
env -i PATH=/usr/bin:/bin HOME="$tmp" TZ=UTC LANG=C.UTF-8 \
  semeru/bin/java -XX:+FlightRecorder "-XX:StartFlightRecording=filename=$tmp/native.jfr" \
  Observe hybrid "$tmp/key.p12" "$tmp/cert.pem" "$tmp/api-not-used.jfr"
test -s "$tmp/native.jfr"
jdk28/bin/jfr summary "$tmp/native.jfr" > "$tmp/summary"
jdk28/bin/jfr metadata "$tmp/native.jfr" > "$tmp/meta"
jdk28/bin/jfr print --json --events jdk.TLSHandshake "$tmp/native.jfr" > "$tmp/events"
python3 - "$tmp" <<'PY'
import json,re,sys
from pathlib import Path
d=Path(sys.argv[1])
recording=json.loads((d/'events').read_text())
assert recording['recording']['events'] == []
block=re.search(r'@Name\("jdk\.TLSHandshake"\).*?class TLSHandshake\b[^\{]*\{(.*?)\n\}',(d/'meta').read_text(), re.S)
assert block and 'namedGroup' not in block[1]
assert re.search(r'(?m)^ jdk\.JVMInformation\s+[1-9]',(d/'summary').read_text())
print('OpenJ9 startup recorder: valid file; jdk.TLSHandshake in metadata, no namedGroup, 0 TLSHandshake events; jdk.JVMInformation present.')
PY
