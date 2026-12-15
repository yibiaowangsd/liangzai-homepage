# ML-DSA external μ key-binding experiment

Debian 13.7 x86-64, GCC 14.2.0, OpenSSL 3.5.10 default provider.
This is a local diagnostic, not production code or a validation claim.

```sh
cc -std=c11 -O2 -Wall -Wextra -Werror mldsa-external-mu.c $(pkg-config --cflags --libs openssl) -o /tmp/mldsa-mu-check
/tmp/mldsa-mu-check > /tmp/mldsa-mu-run1.txt
/tmp/mldsa-mu-check > /tmp/mldsa-mu-run2.txt
cmp /tmp/mldsa-mu-run1.txt /tmp/mldsa-mu-run2.txt
cmp /tmp/mldsa-mu-run1.txt result.txt
sha256sum /tmp/mldsa-mu-run1.txt
```

Fresh disposable keys on each run. Only deterministic assertions and byte lengths are printed; aggregate log SHA-256: `f0dc4237246454e911fb721abe0080a72e0d32a084374cf17d02571064513749`. A successful trial demonstrates mode/key binding and wrong-key recovery behavior, not certificate validation or a vulnerability. HashML-DSA comparison uses manual standard framing and the documented test-only no-encoding mode, not a standalone OpenSSL HashML-DSA algorithm.
