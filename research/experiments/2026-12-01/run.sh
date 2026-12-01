#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
source_file="$PWD/two_hops.c"
work="$(mktemp -d)"
trap 'rm -rf -- "$work"' EXIT
cd -- "$work"
umask 077
export OPENSSL_CONF=/dev/null
openssl req -new -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -days 2 \
  -subj /CN=Two-Hop-Test-CA -addext 'basicConstraints=critical,CA:TRUE' \
  -addext 'keyUsage=critical,keyCertSign,cRLSign' -keyout ca.key -out test-ca.pem 2>ca.log || { cat ca.log >&2; exit 1; }
for peer in edge origin; do
  openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes \
    -subj "/CN=$peer.test" -keyout "$peer.key" -out "$peer.csr" 2>"$peer.log" || { cat "$peer.log" >&2; exit 1; }
  printf 'basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature\nextendedKeyUsage=serverAuth\nsubjectAltName=DNS:%s.test\n' "$peer" > "$peer.ext"
  openssl x509 -req -in "$peer.csr" -CA test-ca.pem -CAkey ca.key -CAcreateserial -days 2 \
    -extfile "$peer.ext" -out "$peer.pem" 2>"$peer.log" || { cat "$peer.log" >&2; exit 1; }
done
# pkg-config supplies the compiler and linker flags for the selected OpenSSL build.
cc -std=c17 -Wall -Wextra -Werror "$source_file" $(pkg-config --cflags --libs openssl) -o two_hops
./two_hops
