#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -sha256 -noenc \
  -days 1 -subj /CN=async.test -addext subjectAltName=DNS:async.test \
  -keyout "$tmp/key.pem" -out "$tmp/cert.pem" >"$tmp/req.log" 2>&1
cc -std=c11 -O2 -Wall -Wextra -Werror async_tls.c -o "$tmp/async_tls" \
  $(pkg-config --cflags --libs openssl)
"$tmp/async_tls" "$tmp/cert.pem" "$tmp/key.pem"
