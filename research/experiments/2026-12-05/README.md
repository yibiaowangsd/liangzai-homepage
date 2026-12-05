# Java TLS group evidence preflight (local, Dec 5, 2026)

Debian 13 x86-64, OpenSSL 3.5.9 for temporary credentials, JDK 28 EA javac --release 25, isolated loopback. No external TLS peer, customer systems, benchmarks or scanner integration. Successful pairs fix the ECDSA P-256 test credential, TLS 1.3, TLS_AES_128_GCM_SHA256, hostname validation and application byte. Per-process fresh contexts avoid cross-case session reuse. Profiles: both-side hybrid permitted with hybrid-only server, both-side client against x25519-only server, hybrid-only client against x25519-only server. Compare client-consumed ServerHello key_share and the two endpoints' results. Do not infer group from ClientHello offers. JSSE format parser is fixture/version-specific, not a production parser.

Setup binary downloads (Linux x64 archive SHA-256):
- IBM Semeru Open Edition 25.0.5.0 JRE, dead27a708a2b843ed0787b7fceb92fed04245718474da51577599183e54a958, directory semeru.
- Eclipse Temurin 27.0.1.1+4 JRE, 9e15835ca3451a0089aac2c3667c009bc2743b9cb15030a14c6f5ec05f8d5aaf, directory temurin27.
- OpenJDK 28-ea+26 build 2195 archive 6f8e6ab917f233ae3a880a6b6cb8a68489fcbce4778f322682b590871304147d, directory jdk28.

```sh
jdk28/bin/javac --release 25 Observe.java
bash run-preflight.sh semeru temurin27 jdk28
bash run-native-semeru.sh
```

The preflight enables TLSHandshake explicitly through the Java API where available; default config declared false on both HotSpot builds. The nine cases were rerun three times on Dec 5 with identical summary output. Semeru reports the Java API unavailable for this build even with -XX:+FlightRecorder, not proof that it has no flight recorder. The native startup recorder did produce an analyzable file with VM events. TLSHandshake declaration was in that file's metadata but had no namedGroup and no actual TLSHandshake events in the recording of one known hybrid session. No other native recording setups were tested. Temurin signaled completion without the field; 28 EA reported group for each endpoint and matched final ServerHello. With disjoint policies both endpoints rejected in all builds, no consumed ServerHello and zero completion JFR events where the Java API could record. Failures are known from endpoints, not inferred from missing events. N/A coverage is upstream source only, not executed. The accompanying text files retain only case outcomes; raw captures and throwaway keys are removed by shell trap.

Release archives: [IBM Semeru](https://github.com/ibmruntimes/semeru25-binaries/releases/tag/jdk-25.0.5.0), [Eclipse Temurin](https://github.com/adoptium/temurin27-binaries/releases/tag/jdk-27.0.1.1%2B4), [pinned OpenJDK EA](https://download.java.net/java/early_access/jdk28/26/GPL/openjdk-28-ea+26_linux-x64_bin.tar.gz). Check the three Linux x64 tarballs against the hashes above before extracting. Do not use production material as fixtures.
