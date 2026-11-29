# OpenSSL 3.5.9 TLS provider/context activation fixture

Linux x86-64, using the verified upstream OpenSSL 3.5.9 source archive and its local test build. The fixture embeds the upstream synthetic TLS provider object. It is not an external dynamic module, a real PQ primitive, or a TLS interoperability test across implementations.

```sh
src=/absolute/path/to/built/openssl-3.5.9
cc -Wall -Wextra -Werror -I"$src/include" probe.c \
  "$src/test/sslapitest-bin-tls-provider.o" "$src/libssl.a" "$src/libcrypto.a" \
  -ldl -pthread -o probe
./probe
```

Group and signature discovery are tested separately. The pre-load contexts also switch to the real X25519MLKEM768 group, then back to X25519, each with a fresh connection. One original connection is kept open on an untouched context. Separate pre-load contexts have not yet produced SSL objects when tested following provider load. Both sides use the same binary and OSSL_LIB_CTX; all traffic travels over memory BIOs. Test credentials are created in memory, directly trusted and checked for localhost. The artificial xorkemgroup and xorhmacsig must never be used in production. No ticket, dynamic shared-object hot-swap, revocation, production service routing, performance, or internal TLS/TLCP verified.
