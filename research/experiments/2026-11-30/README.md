# Java ML-KEM evidence fixture (2026-11-30)

This is a local Java JCA/JCE experiment, not a scanner, protocol test, validation
certificate, or performance benchmark. No external input or network is needed
once Java is installed. Keys are freshly generated in memory; the fixture prints
only names, OIDs, lengths, and equality, never key or ciphertext bytes.

Tested on Debian 13 x86-64, Amazon Corretto 25.0.5.1.2 (25.0.5.1+2-LTS).
For the official Linux x64 tar.gz, the observed SHA-256 matched the
[release checksum](https://github.com/corretto/corretto-25/releases/tag/25.0.5.1.2):
`8d2be3f035dbdb7f7475e2f7009b7dc20683bfc351ad41064218c8de596c9644`.

From this directory, run:

```sh
set -e
"$JAVA_HOME/bin/java" -version
"$JAVA_HOME/bin/java" KemEvidence.java > observed.txt
diff -u results.txt observed.txt
```

A different JDK/provider may change fields, including default selection and
whether key parameters can be obtained directly. Expected explicit OIDs and
ciphertext sizes come from RFC 9935 §3 and FIPS 203 Table 3. The simple DER reader
only reads self-generated/re-imported fixtures; do not use it for untrusted
inputs. The last row exercises key generation and import, but intentionally
does not execute KEM.
