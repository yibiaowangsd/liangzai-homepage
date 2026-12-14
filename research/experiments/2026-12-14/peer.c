/* Benign loopback STARTTLS fixture; reports handshake metadata, never keys. */
#include <openssl/ssl.h>
#include <openssl/err.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <signal.h>

static size_t u16(const unsigned char *p) {
    return ((size_t)p[0] << 8) | p[1];
}

static const unsigned char hrr[] = {
    0xcf,0x21,0xad,0x74,0xe5,0x9a,0x61,0x11,0xbe,0x1d,0x8c,0x02,0x1e,0x65,0xb8,0x91,
    0xc2,0xa2,0x11,0x16,0x7a,0xbb,0x8c,0x5e,0x07,0x9e,0x09,0xe2,0xc8,0xa8,0x33,0x9c
};

static int skip(const unsigned char **p, const unsigned char *end, size_t n) {
    if ((size_t)(end - *p) < n) return 0;
    *p += n;
    return 1;
}

static void list(const unsigned char *p, size_t len, int shares) {
    if (len < 2 || u16(p) != len - 2) return;
    const unsigned char *end = p + len;
    p += 2;
    for (; end - p >= (shares ? 4 : 2);) {
        printf(" %04zx", u16(p));
        size_t n = shares ? 4 + u16(p + 2) : 2;
        if (!skip(&p, end, n)) return;
    }
}

static void observe(int write_p, int version, int type, const void *buf, size_t len,
                    SSL *ssl, void *arg) {
    (void)version; (void)ssl; (void)arg;
    const unsigned char *p = buf, *end = p + len;
    if (type != SSL3_RT_HANDSHAKE || len < 38) return;
    if (!write_p && p[0] == SSL3_MT_SERVER_HELLO) {
        puts(memcmp(p + 6, hrr, sizeof(hrr)) == 0 ? "hrr" : "serverhello");
    }
    if (!write_p || p[0] != SSL3_MT_CLIENT_HELLO) return;
    printf("ch %zu\n", len);
    p += 38;
    if (p == end || !skip(&p, end, 1 + p[0])) return;
    if (end - p < 2 || !skip(&p, end, 2 + u16(p))) return;
    if (p == end || !skip(&p, end, 1 + p[0])) return;
    if (end - p < 2 || u16(p) != (size_t)(end - p - 2)) return;
    p += 2;
    while (end - p >= 4) {
        size_t number = u16(p), n = u16(p + 2);
        p += 4;
        if (n > (size_t)(end - p)) return;
        if (number == 10 || number == 51) {
            fputs(number == 10 ? "groups" : "shares", stdout);
            list(p, n, number == 51);
            puts("");
        }
        p += n;
    }
}

static int exchange(SSL *s, const char *out, const char *in, int server) {
    char buf[64];
    size_t n = 0, have = 0, expected = strlen(in);
    if (!server && (SSL_write_ex(s, out, strlen(out), &n) != 1 || n != strlen(out))) return 0;
    while (have < expected) {
        if (SSL_read_ex(s, buf + have, expected - have, &n) != 1 || !n) return 0;
        have += n;
    }
    if (memcmp(buf, in, expected) != 0) return 0;
    if (server && (SSL_write_ex(s, out, strlen(out), &n) != 1 || n != strlen(out))) return 0;
    return 1;
}

int main(int argc, char **argv) {
    if (argc != 6) return 2;
    signal(SIGPIPE, SIG_IGN);
    int server = strcmp(argv[1], "server") == 0;
    SSL_CTX *ctx = SSL_CTX_new(TLS_method());
    if (!ctx || !SSL_CTX_set_min_proto_version(ctx, TLS1_3_VERSION) ||
        !SSL_CTX_set_max_proto_version(ctx, TLS1_3_VERSION) ||
        !SSL_CTX_set1_groups_list(ctx, argv[3])) return 3;
    SSL_CTX_set_ciphersuites(ctx, "TLS_AES_128_GCM_SHA256");
    if (server) {
        SSL_CTX_set_options(ctx, SSL_OP_CIPHER_SERVER_PREFERENCE);
        SSL_CTX_set_num_tickets(ctx, 0);
        if (!SSL_CTX_use_certificate_file(ctx, argv[4], SSL_FILETYPE_PEM) ||
            !SSL_CTX_use_PrivateKey_file(ctx, argv[5], SSL_FILETYPE_PEM)) return 4;
    } else {
        SSL_CTX_set_verify(ctx, SSL_VERIFY_PEER, NULL);
        SSL_CTX_set_msg_callback(ctx, observe);
        if (!SSL_CTX_load_verify_locations(ctx, argv[4], NULL)) return 4;
    }
    SSL *s = SSL_new(ctx);
    if (!s || !SSL_set_fd(s, atoi(argv[2]))) return 5;
    if (!server && (!SSL_set1_host(s, argv[5]) || !SSL_set_tlsext_host_name(s, "mx.test"))) return 5;
    int ok = server ? SSL_accept(s) : SSL_connect(s);
    if (ok == 1) {
        const char *group = SSL_get0_group_name(s);
        printf("selected %s\n", group ? group : "unknown");
        ok = server ? exchange(s, "250 mx.test\r\n", "EHLO client.test\r\n", 1)
                    : exchange(s, "EHLO client.test\r\n", "250 mx.test\r\n", 0);
        if (ok) puts("smtp250");
        SSL_shutdown(s);
    } else {
        printf("tls_failed %ld\n", SSL_get_verify_result(s));
        ERR_print_errors_fp(stderr);
    }
    SSL_free(s);
    SSL_CTX_free(ctx);
    return ok == 1 ? 0 : 6;
}
