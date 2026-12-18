package main

import (
	"bytes"
	"fmt"
	"io"
	"log"

	"filippo.io/age"
)

const chunk = 65536

type meter struct {
	*bytes.Reader
	calls, total int
}

func (m *meter) ReadAt(p []byte, off int64) (int, error) {
	n, err := m.Reader.ReadAt(p, off)
	m.calls++
	m.total += n
	return n, err
}
func check(err error) {
	if err != nil {
		log.Fatal(err)
	}
}
func must(v bool) {
	if !v {
		log.Fatal("round trip or size assertion failed")
	}
}

func run(label string, id age.Identity, recipient age.Recipient) {
	for _, tail := range []int{1024, chunk} {
		plain := make([]byte, 7*chunk+tail)
		for i := range plain {
			plain[i] = byte(i*17 + i/7919)
		}
		var sealed bytes.Buffer
		w, err := age.Encrypt(&sealed, recipient)
		check(err)
		_, err = w.Write(plain)
		check(err)
		check(w.Close())
		blob := sealed.Bytes()
		hdr, err := age.ExtractHeader(bytes.NewReader(blob))
		check(err)
		must(len(blob) == len(hdr)+16+len(plain)+8*16)
		r, err := age.Decrypt(bytes.NewReader(blob), id)
		check(err)
		seq, err := io.ReadAll(r)
		check(err)
		must(bytes.Equal(seq, plain))
		m := &meter{Reader: bytes.NewReader(blob)}
		rr, n, err := age.DecryptReaderAt(m, int64(len(blob)), id)
		check(err)
		must(n == int64(len(plain)))
		fmt.Printf("%s,%d,%d,%d,open,%d,%d\n", label, tail, len(hdr), len(blob), m.calls, m.total)
		steps := []struct {
			name      string
			off, size int
		}{
			{"tail4", len(plain) - 4, 4},
			{"middle4", 2*chunk + 7, 4},
			{"same_chunk4", 2*chunk + 11, 4},
			{"cross4", 4*chunk - 2, 4},
			{"tail_after_eviction4", len(plain) - 4, 4},
		}
		for _, s := range steps {
			count, prev := m.calls, m.total
			out := make([]byte, s.size)
			n, err := rr.ReadAt(out, int64(s.off))
			// io.ReaderAt permits EOF when a full read ends at the input end.
			if err != io.EOF || n != len(out) || s.off+n != len(plain) {
				check(err)
			}
			must(n == len(out) && bytes.Equal(out, plain[s.off:s.off+s.size]))
			fmt.Printf("%s,%d,%d,%d,%s,%d,%d\n", label, tail, len(hdr), len(blob), s.name, m.calls-count, m.total-prev)
		}
	}
}
func main() {
	x, e := age.GenerateX25519Identity()
	check(e)
	h, e := age.GenerateHybridIdentity()
	check(e)
	fmt.Println("recipient,tail_plain_bytes,header_bytes,ciphertext_bytes,stage,underlying_read_calls,underlying_bytes_returned")
	run("X25519", x, x.Recipient())
	run("MLKEM768-X25519", h, h.Recipient())
}
