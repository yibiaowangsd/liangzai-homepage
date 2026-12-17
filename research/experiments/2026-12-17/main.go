// Offline known-answer test; do not reuse deterministic seeds outside test fixtures.
package main

import (
	"bytes"
	"crypto/ecdh"
	"crypto/sha256"
	"crypto/sha3"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"os"

	"github.com/cloudflare/circl/kem/mlkem/mlkem768"
	"github.com/cloudflare/circl/kem/xwing"
)

type vector struct {
	Seed  string
	Pk    string
	Eseed string
	Ct    string
	Ss    string
}

func must[T any](x T, err error) T {
	if err != nil {
		panic(err)
	}
	return x
}
func unhex(s string, n int) []byte {
	b := must(hex.DecodeString(s))
	if len(b) != n {
		panic("bad fixture length")
	}
	return b
}
func join(parts ...[]byte) []byte { return bytes.Join(parts, nil) }
func require(x bool, m string) {
	if !x {
		panic(m)
	}
}

func main() {
	if len(os.Args) != 2 {
		panic("usage: go run . vectors.json")
	}
	var vs []vector
	err := json.Unmarshal(must(os.ReadFile(os.Args[1])), &vs)
	if err != nil {
		panic(err)
	}
	require(len(vs) == 3, "need all three Appendix C vectors")
	label := unhex("5c2e2f2f5e5c", 6)
	c := ecdh.X25519()
	for n, v := range vs {
		seed, pub, es, ct, want := unhex(v.Seed, 32), unhex(v.Pk, 1216), unhex(v.Eseed, 64), unhex(v.Ct, 1120), unhex(v.Ss, 32)
		sk, k := xwing.DeriveKeyPair(seed)
		gotSk, gotPk := make([]byte, 32), make([]byte, 1216)
		sk.Pack(gotSk)
		k.Pack(gotPk)
		gotSS, gotCT, err := xwing.Encapsulate(gotPk, es)
		if err != nil {
			panic(err)
		}
		require(bytes.Equal(gotPk, pub), "KAT public key")
		require(bytes.Equal(gotCT, ct), "KAT ciphertext")
		require(bytes.Equal(gotSS, want), "KAT shared secret")
		require(bytes.Equal(xwing.Decapsulate(ct, gotSk), want), "KAT decapsulation")
		expanded := sha3.SumSHAKE256(seed, 96)
		pkM, skM := mlkem768.NewKeyFromSeed(expanded[:64])
		skX := must(c.NewPrivateKey(expanded[64:]))
		ekX := must(c.NewPrivateKey(es[32:]))
		pkX, ctX := skX.PublicKey().Bytes(), ekX.PublicKey().Bytes()
		ssX := must(ekX.ECDH(skX.PublicKey()))
		ssM, ctM := make([]byte, 32), make([]byte, 1088)
		encM := make([]byte, 1184)
		pkM.Pack(encM)
		pkM.EncapsulateTo(ctM, ssM, es[:32])
		decM := make([]byte, 32)
		skM.DecapsulateTo(decM, ct[:1088])
		require(bytes.Equal(join(encM, pkX), pub) && bytes.Equal(join(ctM, ctX), ct), "component wire bytes")
		require(bytes.Equal(decM, ssM) && bytes.Equal(ssX, must(skX.ECDH(ekX.PublicKey()))), "component decapsulation")
		tlsIKM := join(ssM, ssX)
		input := join(tlsIKM, ctX, pkX, label)
		out := sha3.Sum256(input)
		labelFirst := sha3.Sum256(join(label, tlsIKM, ctX, pkX))
		noLabel := sha3.Sum256(join(tlsIKM, ctX, pkX))
		swapped := sha3.Sum256(join(ssX, ssM, ctX, pkX, label))
		require(len(tlsIKM) == 64 && len(input) == 134 && bytes.Equal(out[:], want), "specified profiles")
		require(out != labelFirst && out != noLabel && out != swapped, "three distinguishing controls")
		fmt.Printf("vector=%d pk=%d ct=%d tls_ikm=%d combiner_input=%d xwing_ss=%d KAT=PASS components=PASS distinct_controls=3\n", n+1, len(pub), len(ct), len(tlsIKM), len(input), len(out))
		fmt.Printf("tls_ikm_sha256=%x\n", sha256.Sum256(tlsIKM))
	}
}
