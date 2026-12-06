#!/usr/bin/env bash
set -euo pipefail
source_dir=${1:?absolute path to built OpenSSL 3.5.9 source tree}
here="$(cd "$(dirname "$0")" && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf -- "$tmp"' EXIT
"$source_dir/apps/openssl" req -x509 -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 \
  -noenc -subj /CN=resume.test -addext subjectAltName=DNS:resume.test \
  -days 1 -keyout "$tmp/key.pem" -out "$tmp/cert.pem" >/dev/null 2>&1
cc -O2 -std=c11 -Wall -Wextra -Werror -I"$source_dir/include" "$here/resume_group.c" \
 "$source_dir/libssl.a" "$source_dir/libcrypto.a" -ldl -pthread -o "$tmp/run"
"$tmp/run" "$tmp/cert.pem" "$tmp/key.pem"
