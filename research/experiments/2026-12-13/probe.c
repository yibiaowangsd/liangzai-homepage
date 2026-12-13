/* Benign local fixture: no sockets, no key or signature content in output logs. */
#include <oqs/oqs.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

int main(int argc, char **argv) {
    if (argc != 3) return 2;
    const uint8_t msg[] = "QR-UOV public size control; synthetic message";
    uint8_t different[sizeof(msg)];
    memcpy(different, msg, sizeof(msg));
    different[0] = 'X';
    OQS_init();
    OQS_SIG *sig = OQS_SIG_new(argv[1]);
    if (!sig) { OQS_destroy(); return 3; }
    uint8_t *pk = malloc(sig->length_public_key);
    uint8_t *sk = malloc(sig->length_secret_key);
    uint8_t *s = malloc(sig->length_signature);
    size_t n = 0;
    if (!pk || !sk || !s) return 4;
    int ok = OQS_SIG_keypair(sig, pk, sk) == OQS_SUCCESS &&
             OQS_SIG_sign(sig, s, &n, msg, sizeof(msg) - 1, sk) == OQS_SUCCESS &&
             OQS_SIG_verify(sig, msg, sizeof(msg) - 1, s, n, pk) == OQS_SUCCESS;
    int mismatch = ok && OQS_SIG_verify(sig, different, sizeof(msg) - 1, s, n, pk) != OQS_SUCCESS;
    FILE *out = (ok && mismatch) ? fopen(argv[2], "wb") : NULL;
    const int wrote = out && fwrite(pk, 1, sig->length_public_key, out) == sig->length_public_key;
    const int closed = out && fclose(out) == 0;
    if (wrote && closed) printf("%zu %zu %zu\n", sig->length_public_key, sig->length_signature, n);
    OQS_MEM_secure_free(sk, sig->length_secret_key);
    free(pk);
    free(s);
    OQS_SIG_free(sig);
    OQS_destroy();
    return wrote && closed ? 0 : 5;
}
