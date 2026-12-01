/* OpenSSL 3.5+, independent TLS 1.3 sessions over memory BIO pairs. */
#include <openssl/ssl.h>
#include <openssl/err.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>

#define CLASSIC "X25519"
#define HYBRID "X25519MLKEM768"
#define BOTH HYBRID ":" CLASSIC
#define SUITE "TLS_AES_128_GCM_SHA256"
#define SIG "ecdsa_secp256r1_sha256"

static void require(int condition, const char *what) {
    if (!condition) {
        fprintf(stderr, "check failed: %s\n", what);
        ERR_print_errors_fp(stderr);
        exit(1);
    }
}
typedef struct { SSL_CTX *client_ctx, *server_ctx; SSL *client, *server; } Pair;
typedef struct { const char *group; const char *sig; int reason; } Observation;

static SSL_CTX *context(int server, const char *groups, const char *cert, const char *key) {
    SSL_CTX *c = SSL_CTX_new(server ? TLS_server_method() : TLS_client_method());
    require(c != NULL, "SSL_CTX_new");
    require(SSL_CTX_set_min_proto_version(c, TLS1_3_VERSION) == 1, "TLS min");
    require(SSL_CTX_set_max_proto_version(c, TLS1_3_VERSION) == 1, "TLS max");
    require(SSL_CTX_set_ciphersuites(c, SUITE) == 1, "suite");
    require(SSL_CTX_set1_sigalgs_list(c, SIG) == 1, "signature scheme");
    require(SSL_CTX_set1_groups_list(c, groups) == 1, "groups");
    SSL_CTX_set_session_cache_mode(c, SSL_SESS_CACHE_OFF);
    if (server) {
        require(SSL_CTX_set_num_tickets(c, 0) == 1, "disable tickets");
        require(SSL_CTX_use_certificate_file(c, cert, SSL_FILETYPE_PEM) == 1, "certificate");
        require(SSL_CTX_use_PrivateKey_file(c, key, SSL_FILETYPE_PEM) == 1, "private key");
        require(SSL_CTX_check_private_key(c) == 1, "key matches cert");
    } else {
        SSL_CTX_set_verify(c, SSL_VERIFY_PEER, NULL);
        require(SSL_CTX_load_verify_locations(c, "test-ca.pem", NULL) == 1, "trust CA");
    }
    return c;
}

static Pair open_pair(const char *client_groups, const char *server_groups,
                      const char *cert, const char *key, const char *host) {
    Pair b;
    BIO *left = NULL, *right = NULL;
    b.client_ctx = context(0, client_groups, NULL, NULL);
    b.server_ctx = context(1, server_groups, cert, key);
    b.client = SSL_new(b.client_ctx);
    b.server = SSL_new(b.server_ctx);
    require(b.client && b.server, "SSL_new");
    require(BIO_new_bio_pair(&left, 0, &right, 0) == 1, "BIO pair");
    SSL_set_bio(b.client, left, left);
    SSL_set_bio(b.server, right, right);
    require(SSL_set1_host(b.client, host) == 1, "verify hostname");
    SSL_set_connect_state(b.client);
    SSL_set_accept_state(b.server);
    return b;
}

static Observation handshake(Pair *b) {
    SSL *sides[] = {b->client, b->server};
    for (int round = 0; round < 100; ++round) {
        for (int side = 0; side < 2; ++side) {
            SSL *s = sides[side];
            if (SSL_is_init_finished(s)) continue;
            ERR_clear_error();
            int rc = SSL_do_handshake(s);
            if (rc != 1) {
                int e = SSL_get_error(s, rc);
                if (e != SSL_ERROR_WANT_READ && e != SSL_ERROR_WANT_WRITE) {
                    int reason = ERR_GET_REASON(ERR_peek_last_error());
                    require(e == SSL_ERROR_SSL && reason != 0, "protocol error reason");
                    return (Observation){NULL, NULL, reason};
                }
            }
        }
        if (SSL_is_init_finished(b->client) && SSL_is_init_finished(b->server)) {
            require(SSL_session_reused(b->client) == 0, "fresh handshake");
            require(SSL_get_verify_result(b->client) == X509_V_OK &&
                    SSL_get0_peer_certificate(b->client) != NULL, "verified peer");
            const char *g = SSL_get0_group_name(b->client);
            const char *server_g = SSL_get0_group_name(b->server);
            const char *sig = NULL;
            require(SSL_get0_peer_signature_name(b->client, &sig) == 1, "signature lookup");
            require(g && server_g && strcmp(g, server_g) == 0, "both group readings agree");
            require(sig != NULL, "peer CertificateVerify signature");
            require(strcmp(SSL_get_cipher_name(b->client), SUITE) == 0, "agreed cipher");
            return (Observation){g, sig, 0};
        }
    }
    require(0, "handshake stalled");
    return (Observation){NULL, NULL, -1};
}

/* Small fixed messages only; loop for reads to check exactly what arrived. */
static void transfer(SSL *sender, SSL *receiver, const char *message, char *received) {
    size_t n = strlen(message), sent = 0, used = 0;
    require(SSL_write_ex(sender, message, n, &sent) == 1 && sent == n, "write app bytes");
    while (used < n) {
        size_t part = 0;
        require(SSL_read_ex(receiver, received + used, n - used, &part) == 1 && part > 0,
                "read app bytes");
        used += part;
    }
    received[n] = '\0';
    require(strcmp(message, received) == 0, "app bytes matched");
}

static void channel_binding(Pair *b, unsigned char out[32]) {
    unsigned char peer[32];
    static const char label[] = "EXPORTER-Channel-Binding";
    const unsigned char empty[] = "";
    require(SSL_export_keying_material(b->client, out, 32, label, sizeof(label)-1,
                                       empty, 0, 1) == 1, "client exporter");
    require(SSL_export_keying_material(b->server, peer, 32, label, sizeof(label)-1,
                                       empty, 0, 1) == 1, "server exporter");
    require(CRYPTO_memcmp(out, peer, 32) == 0, "within-hop exporters match");
    OPENSSL_cleanse(peer, sizeof peer);
}

static void close_pair(Pair *b) {
    SSL_free(b->client);
    SSL_free(b->server);
    SSL_CTX_free(b->client_ctx);
    SSL_CTX_free(b->server_ctx);
}

static void scenario(const char *label, const char *front, const char *back_client,
                     const char *back_server, const char *expect_back, int expect_error) {
    Pair f = open_pair(front, front, "edge.pem", "edge.key", "edge.test");
    Pair b = open_pair(back_client, back_server, "origin.pem", "origin.key",
                       expect_error == SSL_R_CERTIFICATE_VERIFY_FAILED ? "wrong.test" : "origin.test");
    Observation f_obs = handshake(&f);
    require(f_obs.group && strcasecmp(f_obs.group, front) == 0 && strcmp(f_obs.sig, SIG) == 0,
            "front group and signature");
    Observation b_obs = handshake(&b);
    require(b_obs.reason == expect_error, "upstream error expectation");
    if (expect_error == SSL_R_CERTIFICATE_VERIFY_FAILED) {
        require(SSL_get_verify_result(b.client) == X509_V_ERR_HOSTNAME_MISMATCH,
                "upstream failed for hostname, not trust chain");
    }

    int delivered = 0, all_hybrid = 0;
    if (b_obs.reason == 0) {
        char request_at_edge[64], request_at_origin[64], reply_at_edge[64], reply_at_browser[64];
        require(b_obs.group && strcasecmp(b_obs.group, expect_back) == 0 &&
                strcmp(b_obs.sig, SIG) == 0, "back group and signature");
        transfer(f.client, f.server, "synthetic-request", request_at_edge);
        transfer(b.client, b.server, request_at_edge, request_at_origin);
        require(strcmp(request_at_origin, "synthetic-request") == 0, "origin request");
        transfer(b.server, b.client, "origin-ack", reply_at_edge);
        transfer(f.server, f.client, reply_at_edge, reply_at_browser);
        require(strcmp(reply_at_browser, "origin-ack") == 0, "browser receives origin ACK");
        unsigned char front_binding[32], back_binding[32];
        channel_binding(&f, front_binding);
        channel_binding(&b, back_binding);
        require(CRYPTO_memcmp(front_binding, back_binding, 32) != 0, "distinct hop bindings");
        OPENSSL_cleanse(front_binding, sizeof front_binding);
        OPENSSL_cleanse(back_binding, sizeof back_binding);
        delivered = 1;
        all_hybrid = strcasecmp(f_obs.group, HYBRID) == 0 && strcasecmp(b_obs.group, HYBRID) == 0;
    }
    printf("%s | %s / %s | %s / %s | %s | %s | %s\n", label, f_obs.group, f_obs.sig,
           b_obs.group ? b_obs.group : "no established TLS",
           b_obs.sig ? b_obs.sig :
                (expect_error == SSL_R_NO_SUITABLE_KEY_SHARE ? "no suitable key share" : "hostname mismatch"),
           delivered ? "origin ACK" : "not sent",
           all_hybrid ? "yes" : "no",
           delivered ? "match within each hop, differ across hops" : "not compared");
    close_pair(&b);
    close_pair(&f);
}

int main(void) {
    printf("%s\n", OpenSSL_version(OPENSSL_VERSION));
    puts("case | browser-edge group / signature | edge-origin group / signature or rejection | application result | both groups hybrid | channel binding");
    scenario("classic baseline", CLASSIC, CLASSIC, CLASSIC, CLASSIC, 0);
    scenario("edge hybrid / upstream compatible", HYBRID, BOTH, CLASSIC, CLASSIC, 0);
    scenario("edge classic / upstream hybrid", CLASSIC, HYBRID, HYBRID, HYBRID, 0);
    scenario("both hybrid", HYBRID, HYBRID, HYBRID, HYBRID, 0);
    scenario("strict incompatible origin", HYBRID, HYBRID, CLASSIC, NULL, SSL_R_NO_SUITABLE_KEY_SHARE);
    scenario("wrong origin name", HYBRID, HYBRID, HYBRID, NULL, SSL_R_CERTIFICATE_VERIFY_FAILED);
    return 0;
}
