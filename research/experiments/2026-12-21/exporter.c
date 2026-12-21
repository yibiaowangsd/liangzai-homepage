#include <openssl/ssl.h>
#include <openssl/err.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static void check(int yes, const char *what) {
  if (!yes) {
    fprintf(stderr, "%s\n", what);
    ERR_print_errors_fp(stderr);
    exit(1);
  }
}
static int step(SSL *s) {
  int rc = SSL_do_handshake(s);
  if (rc == 1) return 1;
  int e = SSL_get_error(s, rc);
  check(e == SSL_ERROR_WANT_READ || e == SSL_ERROR_WANT_WRITE, "handshake");
  return 0;
}
struct observation { int share; int psk; };
static unsigned read16(const unsigned char *p) { return p[0] * 256u + p[1]; }
// Test observer for the single ServerHello of the configured no-retry paths.
static void observe(int write, int version, int type, const void *buf,
                    size_t n, SSL *ssl, void *arg) {
  (void)version;
  (void)ssl;
  const unsigned char *p = buf;
  struct observation *o = arg;
  if (write || type != SSL3_RT_HANDSHAKE || n < 44 || p[0] != SSL3_MT_SERVER_HELLO) return;
  size_t i = 39 + p[38] + 3;
  if (i + 2 > n) return;
  size_t end = i + 2 + read16(p + i);
  if (end != n) return;
  for (i += 2; i + 4 <= end;) {
    unsigned ext = read16(p + i), size = read16(p + i + 2);
    i += 4;
    if (i + size > end) return;
    if (ext == 51 && size >= 4 && read16(p+i+2) == size - 4) o->share = read16(p+i);
    if (ext == 41 && size == 2) o->psk = 1;
    i += size;
  }
}
static void connection(SSL_CTX *ce, SSL_CTX *se, const char *group,
                       SSL_SESSION **ticket, int resume, unsigned char out[32],
                       const unsigned char *prior, int cohort) {
  SSL *c = SSL_new(ce), *s = SSL_new(se);
  BIO *cb = NULL, *sb = NULL;
  check(c && s && BIO_new_bio_pair(&cb, 0, &sb, 0), "BIO pair");
  SSL_set_bio(c, cb, cb);
  SSL_set_bio(s, sb, sb);
  struct observation wire = {0, 0};
  SSL_set_msg_callback(c, observe);
  SSL_set_msg_callback_arg(c, &wire);
  SSL_set_connect_state(c);
  SSL_set_accept_state(s);
  check(SSL_set1_host(c, "localhost") && SSL_set1_groups_list(c, group)
        && SSL_set1_groups_list(s, group), "host/groups");
  if (resume) check(*ticket && SSL_set_session(c, *ticket), "set ticket");
  int dc = 0, ds = 0;
  for (int i = 0; i < 100 && !(dc && ds); ++i) {
    if (!dc) dc = step(c);
    if (!ds) ds = step(s);
  }
  check(dc && ds, "handshake unfinished");
  check(SSL_get_verify_result(c) == X509_V_OK, "verify");
  check(SSL_session_reused(c) == resume && SSL_session_reused(s) == resume, "reuse");
  int group_id = SSL_get_negotiated_group(c);
  const char *actual = SSL_group_to_name(c, group_id);
  check(actual && OPENSSL_strcasecmp(actual, group) == 0, "named group");
  check(wire.share == (strcmp(group, "X25519") == 0 ? 0x001d : 0x11ec)
        && wire.psk == resume, "observed group/PSK");
  const char label[] = "EXPORTER-Channel-Binding";
  const unsigned char empty[] = "";
  unsigned char server[32];
  check(SSL_export_keying_material(c, out, 32, label, sizeof(label)-1, empty, 0, 1)
     && SSL_export_keying_material(s, server, 32, label, sizeof(label)-1, empty, 0, 1), "export");
  int equal = CRYPTO_memcmp(out, server, 32) == 0;
  int matches_old = prior && CRYPTO_memcmp(prior, server, 32) == 0;
  check(equal && !matches_old, "binding comparison");
  if (!resume && !prior) {
    check(SSL_write(s, "x", 1) == 1, "write");
    char data;
    check(SSL_read(c, &data, 1) == 1 && data == 'x', "read through ticket");
    *ticket = SSL_get1_session(c);
    check(*ticket && SSL_SESSION_is_resumable(*ticket) && SSL_SESSION_has_ticket(*ticket), "resumable ticket");
    // Mark orderly shutdown before freeing the connection that issued the ticket.
    SSL_set_shutdown(c, SSL_SENT_SHUTDOWN | SSL_RECEIVED_SHUTDOWN);
  }
  printf("%d,%s,%s,0x%04x,%d,%d,%d,%s\n", cohort, group,
         resume ? "resumed" : prior ? "new_again" : "initial",
         wire.share, wire.psk, resume, equal, prior ? (matches_old ? "yes" : "no") : "na");
  SSL_free(c);
  SSL_free(s);
}
int main(int argc, char **argv) {
  check(argc == 3, "usage: exporter cert key");
  SSL_CTX *c = SSL_CTX_new(TLS_client_method()), *s = SSL_CTX_new(TLS_server_method());
  check(c && s && SSL_CTX_set_min_proto_version(c, TLS1_3_VERSION)
        && SSL_CTX_set_min_proto_version(s, TLS1_3_VERSION), "TLS version");
  check(SSL_CTX_use_certificate_chain_file(s, argv[1])
        && SSL_CTX_use_PrivateKey_file(s, argv[2], SSL_FILETYPE_PEM)
        && SSL_CTX_load_verify_locations(c, argv[1], NULL), "load credentials");
  SSL_CTX_set_verify(c, SSL_VERIFY_PEER, NULL);
  puts("cohort,requested_group,case,serverhello_share,serverhello_psk,resumed,peer_binding_equal,old_binding_matches");
  const char *groups[] = {"X25519", "X25519MLKEM768"};
  for (int i = 1; i <= 10; ++i) {
    for (int g = 0; g < 2; ++g) {
      SSL_SESSION *ticket = NULL;
      unsigned char first[32], later[32];
      connection(c, s, groups[g], &ticket, 0, first, NULL, i);
      connection(c, s, groups[g], &ticket, 1, later, first, i);
      connection(c, s, groups[g], &ticket, 0, later, first, i);
      SSL_SESSION_free(ticket);
    }
  }
  SSL_CTX_free(c);
  SSL_CTX_free(s);
}
