#define _GNU_SOURCE
#include <errno.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <strings.h>
#include <sys/epoll.h>
#include <sys/eventfd.h>
#include <unistd.h>
#include <openssl/async.h>
#include <openssl/err.h>
#include <openssl/ssl.h>

#define OK(x) do { if (!(x)) { \
    fprintf(stderr, "%d: %s\n", __LINE__, #x); ERR_print_errors_fp(stderr); \
    exit(1); } } while (0)

struct pair {
    SSL *client, *server;
    unsigned int generation, callbacks, wakeups, resumes;
    int fd, cd, sd, ep;
};
static int cert_cb(SSL *s, void *arg)
{
    struct pair *p = SSL_get_app_data(s);
    ASYNC_JOB *j = ASYNC_get_current_job();
    uint64_t v = 0;
    (void)arg;
    OK(p && j && ++p->callbacks == 1);
    ASYNC_WAIT_CTX *w = ASYNC_get_wait_ctx(j);
    p->fd = eventfd(0, EFD_CLOEXEC | EFD_NONBLOCK);
    OK(p->fd >= 0);
    OK(ASYNC_WAIT_CTX_set_wait_fd(w, p, p->fd, NULL, NULL));
    OK(ASYNC_pause_job());
    OK(read(p->fd, &v, sizeof(v)) == (ssize_t)sizeof(v) && v == 1);
    p->wakeups++;
    OK(read(p->fd, &v, sizeof(v)) == -1 && errno == EAGAIN);
    OK(ASYNC_WAIT_CTX_clear_fd(w, p));
    OK(epoll_ctl(p->ep, EPOLL_CTL_DEL, p->fd, NULL) == 0);
    OK(close(p->fd) == 0);
    p->fd = -1;
    return 1;
}
static int step(SSL *s, int *done)
{
    if (*done) return SSL_ERROR_NONE;
    ERR_clear_error();
    int r = SSL_do_handshake(s);
    if (r == 1) { *done = 1; return SSL_ERROR_NONE; }
    int e = SSL_get_error(s, r);
    OK(e == SSL_ERROR_WANT_READ || e == SSL_ERROR_WANT_WRITE ||
       e == SSL_ERROR_WANT_ASYNC || e == SSL_ERROR_WANT_ASYNC_JOB);
    return e;
}
static void open_pair(struct pair *p, SSL_CTX *cc, SSL_CTX *sc, int ep,
                      unsigned int generation)
{
    BIO *a, *b;
    *p = (struct pair){.generation = generation, .fd = -1, .ep = ep};
    OK((p->client = SSL_new(cc)) && (p->server = SSL_new(sc)));
    OK(SSL_set_app_data(p->server, p));
    OK(SSL_set1_host(p->client, "async.test"));
    SSL_set_connect_state(p->client);
    SSL_set_accept_state(p->server);
    OK(BIO_new_bio_pair(&a, 0, &b, 0));
    SSL_set_bio(p->client, a, a);
    SSL_set_bio(p->server, b, b);
    OK(step(p->client, &p->cd) == SSL_ERROR_WANT_READ);
}
static void arm(struct pair *p)
{
    OSSL_ASYNC_FD fd;
    size_t n = 0;
    OK(SSL_get_all_async_fds(p->server, NULL, &n) && n == 1);
    OK(SSL_get_all_async_fds(p->server, &fd, &n) && n == 1 && fd == p->fd);
    struct epoll_event ev = {.events = EPOLLIN, .data.u64 = p->generation};
    OK(epoll_ctl(p->ep, EPOLL_CTL_ADD, fd, &ev) == 0);
}
static struct epoll_event ready(struct pair *p)
{
    uint64_t v = 1;
    struct epoll_event ev;
    OK(write(p->fd, &v, sizeof(v)) == (ssize_t)sizeof(v));
    OK(epoll_wait(p->ep, &ev, 1, 1000) == 1 && ev.events == EPOLLIN);
    return ev;
}
static int dispatch(struct pair *p, struct epoll_event ev)
{
    /* The saved epoll payload identifies the registration, not a numeric fd.
       This harness uses a globally unique generation per one-shot operation. */
    if (p->fd < 0 || ev.data.u64 != p->generation) return 0;
    p->resumes++;
    int e = step(p->server, &p->sd);
    OK(e == SSL_ERROR_NONE || e == SSL_ERROR_WANT_READ);
    return 1;
}
static void finish(struct pair *p, const char *expected_group)
{
    size_t n = 0;
    OK(SSL_get_all_async_fds(p->server, NULL, &n) && n == 0);
    for (int i = 0; i < 8 && (!p->cd || !p->sd); ++i) {
        int a = step(p->client, &p->cd), b = step(p->server, &p->sd);
        OK((a == SSL_ERROR_NONE || a == SSL_ERROR_WANT_READ) &&
           (b == SSL_ERROR_NONE || b == SSL_ERROR_WANT_READ));
    }
    OK(p->cd && p->sd && p->callbacks == 1 && p->wakeups == 1 &&
       p->resumes == 1);
    OK(SSL_get_verify_result(p->client) == X509_V_OK);
    OK(SSL_version(p->client) == TLS1_3_VERSION);
    X509 *cert = SSL_get1_peer_certificate(p->client);
    OK(cert);
    X509_free(cert);
    int group = (int)SSL_get_negotiated_group(p->client);
    const char *name = SSL_group_to_name(p->client, group);
    OK(name && !strcasecmp(name, expected_group) &&
       SSL_get_negotiated_group(p->server) == group);
    unsigned char msg = 0;
    OK(SSL_write(p->client, "Y", 1) == 1);
    OK(SSL_read(p->server, &msg, 1) == 1 && msg == 'Y');
    SSL_free(p->client);
    SSL_free(p->server);
}
static void profile(const char *group, const char *cert, const char *key, size_t capacity)
{
    SSL_CTX *cc = SSL_CTX_new(TLS_client_method());
    SSL_CTX *sc = SSL_CTX_new(TLS_server_method());
    struct pair a, b;
    OK(cc && sc && ASYNC_init_thread(capacity, capacity));
    OK(SSL_CTX_set_min_proto_version(cc, TLS1_3_VERSION));
    OK(SSL_CTX_set_min_proto_version(sc, TLS1_3_VERSION));
    OK(SSL_CTX_set_max_proto_version(cc, TLS1_3_VERSION));
    OK(SSL_CTX_set_max_proto_version(sc, TLS1_3_VERSION));
    OK(SSL_CTX_set_ciphersuites(cc, "TLS_AES_128_GCM_SHA256"));
    OK(SSL_CTX_set_ciphersuites(sc, "TLS_AES_128_GCM_SHA256"));
    OK(SSL_CTX_set1_groups_list(cc, group));
    OK(SSL_CTX_set1_groups_list(sc, group));
    OK(SSL_CTX_set1_sigalgs_list(cc, "ecdsa_secp256r1_sha256"));
    OK(SSL_CTX_set1_sigalgs_list(sc, "ecdsa_secp256r1_sha256"));
    SSL_CTX_set_verify(cc, SSL_VERIFY_PEER, NULL);
    OK(SSL_CTX_load_verify_locations(cc, cert, NULL));
    OK(SSL_CTX_use_certificate_file(sc, cert, SSL_FILETYPE_PEM));
    OK(SSL_CTX_use_PrivateKey_file(sc, key, SSL_FILETYPE_PEM));
    OK(SSL_CTX_check_private_key(sc));
    OK(SSL_CTX_set_num_tickets(sc, 0));
    SSL_CTX_set_mode(sc, SSL_MODE_ASYNC);
    SSL_CTX_set_cert_cb(sc, cert_cb, NULL);
    int ep = epoll_create1(EPOLL_CLOEXEC);
    OK(ep >= 0);
    open_pair(&a, cc, sc, ep, 1);
    open_pair(&b, cc, sc, ep, 2);
    OK(step(a.server, &a.sd) == SSL_ERROR_WANT_ASYNC);
    OK(SSL_waiting_for_async(a.server));
    arm(&a);
    const int reused_fd = a.fd;
    int b_first = step(b.server, &b.sd);
    if (capacity == 1) {
        OK(b_first == SSL_ERROR_WANT_ASYNC_JOB);
        OK(!SSL_waiting_for_async(b.server) && b.callbacks == 0);
        size_t n = 0;
        OK(SSL_get_all_async_fds(b.server, NULL, &n) && n == 0);
    } else {
        OK(b_first == SSL_ERROR_WANT_ASYNC && b.fd != reused_fd);
        OK(SSL_waiting_for_async(b.server) && b.callbacks == 1);
        arm(&b);
    }
    struct epoll_event saved_a = ready(&a), no_event;
    OK(dispatch(&a, saved_a) == 1 && dispatch(&a, saved_a) == 0);
    finish(&a, group);
    if (capacity == 1) {
        OK(step(b.server, &b.sd) == SSL_ERROR_WANT_ASYNC);
        OK(b.fd == reused_fd && SSL_waiting_for_async(b.server));
        arm(&b);
    }
    OK(dispatch(&b, saved_a) == 0 && b.resumes == 0);
    OK(epoll_wait(ep, &no_event, 1, 0) == 0);
    struct epoll_event live_b = ready(&b);
    OK(dispatch(&b, live_b) == 1 && dispatch(&b, live_b) == 0);
    finish(&b, group);
    printf("%s slots=%zu A=WANT_ASYNC B=%s fd_reused=%s"
           " stale_A_rejected=yes duplicate_rejected=yes"
           " A_and_B_tls_verified=yes app_bytes=1+1\n", group, capacity,
           capacity == 1 ? "WANT_ASYNC_JOB->WANT_ASYNC" : "WANT_ASYNC",
           capacity == 1 ? "yes" : "no");
    OK(close(ep) == 0);
    SSL_CTX_free(cc);
    SSL_CTX_free(sc);
    ASYNC_cleanup_thread();
}
int main(int argc, char **argv)
{
    OK(argc == 3 && ASYNC_is_capable());
    puts(OpenSSL_version(OPENSSL_VERSION));
    for (size_t capacity = 1; capacity <= 2; capacity++) {
        profile("X25519", argv[1], argv[2], capacity);
        profile("X25519MLKEM768", argv[1], argv[2], capacity);
    }
    return 0;
}
