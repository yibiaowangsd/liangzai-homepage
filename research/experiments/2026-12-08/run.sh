#!/usr/bin/env sh
set -eu
src=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
cd "$dir"
umask 077
openssl version >&2
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -noenc -days 2 -subj /CN=server.test -addext subjectAltName=DNS:server.test -keyout server.key -out server.pem
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -noenc -days 2 -subj /CN=client.test -keyout ec.key -out ec.pem
openssl req -x509 -newkey ML-DSA-65 -noenc -days 2 -subj /CN=client.test -keyout pq.key -out pq.pem
cat ec.pem pq.pem > clients.pem
cc -O2 -Wall -Wextra -Werror "$src/pha.c" $(pkg-config --cflags --libs openssl) -o pha
./pha
