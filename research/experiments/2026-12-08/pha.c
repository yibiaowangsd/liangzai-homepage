#include <openssl/ssl.h>
#include <openssl/err.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

typedef struct {
    int requests, verify, finished;
    size_t request_bytes, cert_bytes, verify_bytes, finished_bytes;
    unsigned scheme;
    unsigned char request_context[255];
    size_t context_len;
    int context_match;
} Trace;

static void need(int ok, const char *what) {
    if (!ok) { fprintf(stderr, "%s\n", what); ERR_print_errors_fp(stderr); exit(1); }
}

static void observe(int outgoing, int version, int type, const void *data,
                    size_t len, SSL *ssl, void *arg) {
    (void)version; (void)ssl;
    if (outgoing || type != SSL3_RT_HANDSHAKE || len < 4) return;
    const unsigned char *p = data;
    Trace *t = arg; /* Server-side receive only. Outgoing request counted separately. */
    if (p[0] == SSL3_MT_CERTIFICATE) {
        t->cert_bytes += len;
        if (len >= 5 && p[4] && p[4] == t->context_len && len >= 5 + t->context_len)
            t->context_match = memcmp(p + 5, t->request_context, t->context_len) == 0;
    }
    if (p[0] == SSL3_MT_CERTIFICATE_VERIFY && len >= 8) {
        t->verify++; t->verify_bytes += len;
        t->scheme = (unsigned)p[4] * 256u + p[5];
    }
    if (p[0] == SSL3_MT_FINISHED) { t->finished++; t->finished_bytes += len; }
}

static void server_trace(int out, int ver, int type, const void *data,
                         size_t len, SSL *ssl, void *arg) {
    Trace *t = arg;
    const unsigned char *p = data;
    if (out && type == SSL3_RT_HANDSHAKE && len >= 4 && p[0] == SSL3_MT_CERTIFICATE_REQUEST) {
        t->requests++; t->request_bytes += len;
        if (len >= 5 && len >= 5u + p[4]) {
            t->context_len = p[4];
            memcpy(t->request_context, p + 5, t->context_len);
        }
    }
    observe(out, ver, type, data, len, ssl, arg);
}

static void credential(SSL_CTX *ctx, const char *base) {
    char cert[64], key[64];
    snprintf(cert, sizeof cert, "%s.pem", base);
    snprintf(key, sizeof key, "%s.key", base);
    need(SSL_CTX_use_certificate_chain_file(ctx, cert) == 1, "certificate");
    need(SSL_CTX_use_PrivateKey_file(ctx, key, SSL_FILETYPE_PEM) == 1, "key");
    need(SSL_CTX_check_private_key(ctx) == 1, "matching key");
}

static int step(SSL *s) {
    if (SSL_is_init_finished(s)) return 1;
    int r = SSL_do_handshake(s);
    if (r != 1) {
        int e = SSL_get_error(s, r);
        need(e == SSL_ERROR_WANT_READ || e == SSL_ERROR_WANT_WRITE, "handshake");
    }
    return r == 1;
}

static int identity(SSL *s) {
    return SSL_get0_peer_certificate(s) != NULL && SSL_get_verify_result(s) == X509_V_OK;
}

static void app(SSL *from, SSL *to, unsigned char marker) {
    unsigned char got;
    need(SSL_write(from, &marker, 1) == 1, "write marker");
    need(SSL_read(to, &got, 1) == 1 && got == marker, "read marker");
}

static void exporter(SSL *s, unsigned char *out) {
    static const char label[] = "EXPORTER-lab-pha";
    need(SSL_export_keying_material(s, out, 32, label, sizeof label - 1, NULL, 0, 0) == 1, "exporter");
}

static void run(const char *mode, const char *group, const char *cred) {
    int initial = !strcmp(mode,"initial");
    int advertise = strcmp(mode,"no_extension") != 0;
    int client_has_cred = strcmp(cred,"none") != 0;
    Trace t = {0};
    SSL_CTX *sc = SSL_CTX_new(TLS_server_method()), *cc = SSL_CTX_new(TLS_client_method());
    need(sc && cc, "contexts");
    SSL_CTX *contexts[] = {sc, cc};
    for (size_t i=0; i<2; ++i) {
        need(SSL_CTX_set_min_proto_version(contexts[i], TLS1_3_VERSION) == 1, "min TLS");
        need(SSL_CTX_set_max_proto_version(contexts[i], TLS1_3_VERSION) == 1, "max TLS");
        need(SSL_CTX_set1_groups_list(contexts[i], group) == 1, "supported group");
        need(SSL_CTX_set_ciphersuites(contexts[i],"TLS_AES_128_GCM_SHA256") == 1, "suite");
        SSL_CTX_set_options(contexts[i], SSL_OP_NO_TX_CERTIFICATE_COMPRESSION | SSL_OP_NO_RX_CERTIFICATE_COMPRESSION);
    }
    need(SSL_CTX_set_num_tickets(sc,0) == 1,"disable tickets");
    SSL_CTX_set_verify(sc, SSL_VERIFY_PEER | (initial ? SSL_VERIFY_FAIL_IF_NO_PEER_CERT : SSL_VERIFY_POST_HANDSHAKE), NULL);
    SSL_CTX_set_verify(cc, SSL_VERIFY_PEER, NULL);
    SSL_CTX_set_msg_callback(sc, server_trace);
    SSL_CTX_set_msg_callback_arg(sc, &t);
    need(SSL_CTX_load_verify_locations(cc,"server.pem",NULL) == 1,"trust test server");
    need(SSL_CTX_load_verify_locations(sc,"clients.pem",NULL) == 1,"trust test clients");
    credential(sc,"server");
    if (client_has_cred) credential(cc,cred);
    SSL *s = SSL_new(sc), *c = SSL_new(cc);
    BIO *sb = NULL, *cb = NULL;
    need(s && c && BIO_new_bio_pair(&sb,0,&cb,0) == 1,"BIO pair");
    SSL_set_bio(s,sb,sb); SSL_set_bio(c,cb,cb);
    SSL_set_accept_state(s); SSL_set_connect_state(c);
    need(SSL_set1_host(c,"server.test") == 1,"host check");
    SSL_set_post_handshake_auth(c,advertise);
    for(int i=0; i<32 && !(SSL_is_init_finished(s) && SSL_is_init_finished(c)); ++i) {
        step(c); step(s);
    }
    need(SSL_is_init_finished(s) && SSL_is_init_finished(c) && identity(c), "initial handshake complete and server verified");
    need(!strcasecmp(SSL_get0_group_name(s),group) && !strcasecmp(SSL_get0_group_name(c),group), "negotiated group");
    int before = identity(s), queued = -1, at_queue = -1, initial_cv = t.verify;
    size_t initial_client_cert_bytes = t.cert_bytes;
    size_t initial_verify_bytes = t.verify_bytes;
    unsigned char e0[32], e1[32], ec[32];
    exporter(s,e0); exporter(c,ec);
    need(!memcmp(e0,ec,32),"initial exporter agreement");
    app(c,s,'a'); /* Public test marker, never protected work. */
    t = (Trace){0};
    if (!initial) {
        queued = SSL_verify_client_post_handshake(s);
        at_queue = identity(s);
        need(queued == advertise && !at_queue, "request result is not identity");
        if (queued) {
            app(s,c,'b'); /* Flush CertificateRequest; client processes on SSL_read. */
            app(c,s,'c'); /* Server consumes client messages before reading the marker. */
            need(t.requests == 1 && t.finished == 1 && t.context_len == 32 && t.context_match,"post-auth message evidence");
        } else ERR_clear_error();
    }
    exporter(s,e1); exporter(c,ec);
    int final = identity(s);
    need(before == initial && final == (client_has_cred && (initial || advertise)), "expected client identity");
    need(initial_cv == initial && t.verify == (!initial && advertise && client_has_cred), "CertificateVerify count");
    need(!initial || initial_client_cert_bytes > 100, "initial client certificate");
    need(queued != 1 || t.cert_bytes > 0, "post-auth Certificate message");
    need(!memcmp(e0,e1,32) && !memcmp(e1,ec,32), "unchanged exporter on both peers");
    printf("%s,%s,%s,%d,%d,%d,%d,%d,%zu,%zu,%d,%zu,%zu,%zu,%zu,0x%04x,%zu,%d,1\n",
           mode,group,cred,before,queued,at_queue,final,initial_cv,initial_client_cert_bytes,initial_verify_bytes,
           t.verify,t.request_bytes,t.cert_bytes,t.verify_bytes,t.finished_bytes,t.scheme,t.context_len,t.context_match);
    (void)SSL_shutdown(c); (void)SSL_shutdown(s);
    SSL_free(c); SSL_free(s); SSL_CTX_free(cc); SSL_CTX_free(sc);
}

int main(void) {
    puts("mode,group,credential,initial_identity,request_queued,identity_at_queue,final_identity,initial_client_cv,initial_cert_bytes,initial_cv_bytes,pha_client_cv,pha_request_bytes,pha_cert_bytes,pha_cv_bytes,pha_finished_bytes,pha_signature_scheme,pha_context_bytes,pha_context_match,exporter_unchanged");
    run("initial","X25519MLKEM768","ec");
    run("initial","X25519MLKEM768","pq");
    run("pha","X25519MLKEM768","ec");
    run("pha","X25519MLKEM768","pq");
    run("pha","X25519","pq");
    run("pha","X25519MLKEM768","none");
    run("no_extension","X25519MLKEM768","pq");
    return 0;
}
