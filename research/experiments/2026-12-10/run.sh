#!/usr/bin/env bash
set -euo pipefail
# Both paths are prebuilt upstream source directories. No privileged sockets.
O="$(realpath "${1:?OpenSSL 4.1.1 built source path}")"
W="$(realpath "${2:?wolfSSL 5.9.4 built source path}")"
sources="$(cd "$(dirname "$0")" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
cp "$sources"/{peer.c,measure.py} "$work"
cd "$work"
cc -Wall -Wextra -Werror -O2 -I"$O/include" peer.c "$O/libssl.a" "$O/libcrypto.a" -pthread -ldl -o ossl-peer
cc -Wall -Wextra -Werror -O2 -DWOLF -I"$W" peer.c "$W/src/.libs/libwolfssl.a" -pthread -lm -o wolf-peer
"$O/apps/openssl" req -config /etc/ssl/openssl.cnf -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 \
  -nodes -subj /CN=server.test -addext subjectAltName=DNS:server.test -days 2 -out cert.pem -keyout key.pem >&2
python3 measure.py
