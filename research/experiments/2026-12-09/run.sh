#!/usr/bin/env bash
set -euo pipefail
src=$(realpath "${1:?use: bash run.sh /path/to/OpenSSL-4.1.1-source [new-output-directory]}")
output="${2:-./dtls-results}"
here=$(cd -- "$(dirname -- "$0")"; pwd)
[[ -x "$src/apps/openssl" && -f "$src/libssl.a" && -f "$src/libcrypto.a" ]]
[[ "$("$src/apps/openssl" version)" == 'OpenSSL 4.1.1 '* ]]
mkdir -- "$output"
output=$(realpath "$output")
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cd "$tmp"
cc -O2 -Wall -Wextra -Werror -I"$src/include" "$here/dtls.c" "$src/libssl.a" "$src/libcrypto.a" -ldl -pthread -o dtls
export OPENSSL_CONF=/dev/null
for i in {1..5}; do
  for cert in ecdsa mldsa; do
    args=(-new -x509 -days 2 -nodes -subj /CN=server.test -addext subjectAltName=DNS:server.test -keyout "$cert.key" -out "$cert.pem")
    if [[ "$cert" == ecdsa ]]; then
      args+=(-newkey ec -pkeyopt ec_paramgen_curve:prime256v1)
    else
      args+=(-newkey ML-DSA-65)
    fi
    "$src/apps/openssl" req "${args[@]}" >/dev/null 2>"$cert.log" || { cat "$cert.log" >&2; exit 1; }
  done
  ./dtls >"$output/trial-$i.csv"
done
