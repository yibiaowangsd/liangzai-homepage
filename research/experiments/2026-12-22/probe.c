#include <openssl/ssl.h>
#include <openssl/err.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static void require(int ok, const char *message) {
  if (!ok) { fprintf(stderr, "%s\n", message); ERR_print_errors_fp(stderr); exit(1); }
}
static int step(SSL *s) {
  int n = SSL_do_handshake(s);
  if (n == 1) return 1;
  int e = SSL_get_error(s, n);
  require(e == SSL_ERROR_WANT_READ || e == SSL_ERROR_WANT_WRITE, "handshake failed");
  return 0;
}
static unsigned read16(const unsigned char *p) { return p[0] * 256u + p[1]; }
struct seen { unsigned group, cv; };
static void observe(int writing, int version, int type, const void *data, size_t n,
                    SSL *s, void *arg) {
  (void)version; (void)s;
  struct seen *o = arg;
  const unsigned char *p = data;
  if (writing || type != SSL3_RT_HANDSHAKE || n < 6) return;
  if (p[0] == SSL3_MT_CERTIFICATE_VERIFY) o->cv = read16(p+4);
  if (p[0] != SSL3_MT_SERVER_HELLO || n < 44) return;
  size_t i = 42 + p[38];
  if (i + 2 > n || i + 2 + read16(p+i) != n) return;
  for (i += 2; i + 4 <= n;) {
    unsigned ext = read16(p+i), size = read16(p+i+2);
    i += 4;
    if (i + size > n) return;
    if (ext == 51 && size >= 4 && read16(p+i+2) == size-4) o->group = read16(p+i);
    i += size;
  }
}
int main(int argc, char **argv) {
  require(argc == 5, "probe root.pem leaf.pem leaf.key expected-name");
  SSL_CTX *cc = SSL_CTX_new(TLS_client_method()), *sc = SSL_CTX_new(TLS_server_method());
  require(cc && sc && SSL_CTX_set_min_proto_version(cc, TLS1_3_VERSION)
         && SSL_CTX_set_min_proto_version(sc, TLS1_3_VERSION), "TLS contexts");
  require(SSL_CTX_load_verify_locations(cc, argv[1], NULL)
      && SSL_CTX_use_certificate_file(sc, argv[2], SSL_FILETYPE_PEM)
      && SSL_CTX_use_PrivateKey_file(sc, argv[3], SSL_FILETYPE_PEM), "credentials");
  SSL_CTX_set_verify(cc, SSL_VERIFY_PEER, NULL);
  SSL *c = SSL_new(cc), *s = SSL_new(sc);
  BIO *cb, *sb;
  require(c && s && BIO_new_bio_pair(&cb, 0, &sb, 0), "BIO pair");
  SSL_set_bio(c, cb, cb); SSL_set_bio(s, sb, sb);
  SSL_set_connect_state(c); SSL_set_accept_state(s);
  require(SSL_set1_host(c, argv[4]) && SSL_set1_groups_list(c, "X25519MLKEM768")
       && SSL_set1_groups_list(s, "X25519MLKEM768"), "host/group");
  struct seen o = {0, 0};
  SSL_set_msg_callback(c, observe); SSL_set_msg_callback_arg(c, &o);
  int dc = 0, ds = 0, verify = 0;
  for (int i = 0; i < 100 && !(dc && ds); ++i) {
    if (!dc) {
      int n = SSL_do_handshake(c);
      if (n == 1) dc = 1;
      else {
        long x = SSL_get_verify_result(c);
        if (x == X509_V_ERR_HOSTNAME_MISMATCH) { verify = (int)x; break; }
        int e = SSL_get_error(c, n);
        require(e == SSL_ERROR_WANT_READ || e == SSL_ERROR_WANT_WRITE, "client handshake");
      }
    }
    if (!ds) ds = step(s);
  }
  require(o.group == 0x11ec, "missing hybrid ServerHello");
  if (verify) printf("0x%04x,na,%d,0,na,na\n", o.group, verify);
  else {
    require(dc && ds && o.cv && !SSL_session_reused(c) && SSL_get_verify_result(c) == X509_V_OK,
            "not a verified fresh handshake");
    STACK_OF(X509) *chain = SSL_get0_verified_chain(c);
    require(chain && sk_X509_num(chain) == 2, "verified chain length");
    X509 *leaf = sk_X509_value(chain,0);
    ASN1_OBJECT *spki = NULL;
    require(leaf && X509_PUBKEY_get0_param(&spki,NULL,NULL,NULL,X509_get_X509_PUBKEY(leaf)),
            "leaf SPKI");
    char a[128], b[128];
    require(OBJ_obj2txt(a,sizeof(a),spki,1)>0 &&
            OBJ_obj2txt(b,sizeof(b),OBJ_nid2obj(X509_get_signature_nid(leaf)),1)>0,
            "certificate OIDs");
    require(SSL_write(c,"x",1)==1, "application write");
    char sent;
    require(SSL_read(s,&sent,1)==1 && sent=='x', "application read");
    printf("0x%04x,0x%04x,0,1,%s,%s\n",o.group,o.cv,a,b);
  }
  SSL_free(c); SSL_free(s); SSL_CTX_free(cc); SSL_CTX_free(sc);
  return 0;
}
