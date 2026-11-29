#include <openssl/ssl.h>
#include <openssl/provider.h>
#include <openssl/err.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>
#include <unistd.h>
extern OSSL_provider_init_fn tls_provider_init;
#define CHECK(x) do { if (!(x)) { fprintf(stderr,"line %d: %s\n", __LINE__, #x); ERR_print_errors_fp(stderr); exit(1); } } while (0)

static EVP_PKEY *makekey(OSSL_LIB_CTX *lib,const char *alg)
{
    EVP_PKEY_CTX *ctx=EVP_PKEY_CTX_new_from_name(lib,alg,NULL);
    EVP_PKEY *p=NULL;
    CHECK(ctx && EVP_PKEY_keygen_init(ctx)>0);
    if (!strcmp(alg,"EC")) CHECK(EVP_PKEY_CTX_set_group_name(ctx,"P-256")>0);
    CHECK(EVP_PKEY_generate(ctx,&p)>0);
    EVP_PKEY_CTX_free(ctx);
    return p;
}
static X509 *makecert(OSSL_LIB_CTX *lib,EVP_PKEY *p,const EVP_MD *md)
{
    X509 *x=X509_new_ex(lib,NULL);
    CHECK(x && X509_set_version(x,2));
    CHECK(ASN1_INTEGER_set(X509_get_serialNumber(x),1));
    CHECK(X509_gmtime_adj(X509_getm_notBefore(x),-120));
    CHECK(X509_gmtime_adj(X509_getm_notAfter(x),86400));
    CHECK(X509_set_pubkey(x,p));
    X509_NAME *n=X509_get_subject_name(x);
    CHECK(X509_NAME_add_entry_by_txt(n,"CN",MBSTRING_ASC,(const unsigned char *)"localhost",-1,-1,0));
    CHECK(X509_set_issuer_name(x,n) && X509_sign(x,p,md)>0);
    return x;
}
static SSL_CTX *ctx(OSSL_LIB_CTX *lib)
{
    SSL_CTX *x=SSL_CTX_new_ex(lib,NULL,TLS_method());
    CHECK(x && SSL_CTX_set_min_proto_version(x,TLS1_3_VERSION)
        && SSL_CTX_set_max_proto_version(x,TLS1_3_VERSION) && SSL_CTX_set_num_tickets(x,0));
    return x;
}
static void cred(SSL_CTX *s,SSL_CTX *c,X509 *cert,EVP_PKEY *key)
{
    CHECK(SSL_CTX_use_certificate(s,cert) && SSL_CTX_use_PrivateKey(s,key) && SSL_CTX_check_private_key(s));
    CHECK(X509_STORE_add_cert(SSL_CTX_get_cert_store(c),cert));
    SSL_CTX_set_verify(c,SSL_VERIFY_PEER,NULL);
}
static void step(SSL *ssl)
{
    if (SSL_is_init_finished(ssl)) return;
    int n=SSL_do_handshake(ssl);
    if (n!=1) {
        int e=SSL_get_error(ssl,n);
        CHECK(e==SSL_ERROR_WANT_READ || e==SSL_ERROR_WANT_WRITE);
    }
}
static void payload(SSL *s, SSL *c)
{
    char buf[8]={0}; size_t nw=0,nr=0;
    CHECK(SSL_write_ex(c,"ping",4,&nw) && nw==4 && SSL_read_ex(s,buf,sizeof(buf),&nr) && nr==4 && !memcmp(buf,"ping",4));
}
static void hs(SSL_CTX *sctx,SSL_CTX *cctx,const char *expectedGroup,const char *expectedSig,const char *label,SSL **keep)
{
    BIO *a=NULL,*b=NULL;
    SSL *s=SSL_new(sctx), *c=SSL_new(cctx);
    CHECK(s && c && BIO_new_bio_pair(&a,0,&b,0));
    SSL_set_bio(s,a,a); SSL_set_bio(c,b,b);
    SSL_set_accept_state(s); SSL_set_connect_state(c);
    CHECK(SSL_set1_host(c,"localhost"));
    for (int i=0;i<100 && !(SSL_is_init_finished(s)&&SSL_is_init_finished(c));i++) {
        step(c); step(s);
    }
    const char *sig=NULL;
    CHECK(SSL_is_init_finished(s) && SSL_is_init_finished(c) && SSL_get_verify_result(c)==X509_V_OK);
    CHECK(SSL_get0_peer_signature_name(c,&sig) && sig && !strcmp(sig,expectedSig));
    CHECK(SSL_get0_group_name(c) && !strcasecmp(SSL_get0_group_name(c),expectedGroup));
    payload(s,c);
    printf("%s: TLS1.3 group=%s signature=%s trust=OK application=OK\n",label,SSL_get0_group_name(c),sig);
    if (keep) { keep[0]=s; keep[1]=c; }
    else { SSL_free(c); SSL_free(s); }
}
int main(void)
{
    OSSL_LIB_CTX *lib=OSSL_LIB_CTX_new(); CHECK(lib);
    OSSL_PROVIDER *d=OSSL_PROVIDER_load(lib,"default"); CHECK(d);
    CHECK(OSSL_PROVIDER_add_builtin(lib,"tls-provider",tls_provider_init));
    SSL_CTX *cs0=ctx(lib),*cc0=ctx(lib);
    printf("version=%s pid=%ld\n",OpenSSL_version(OPENSSL_VERSION),(long)getpid());
    SSL_CTX *live_s=ctx(lib),*live_c=ctx(lib);
    EVP_PKEY *ec=makekey(lib,"EC");
    X509 *xc=makecert(lib,ec,EVP_sha256());
    cred(live_s,live_c,xc,ec);
    CHECK(SSL_CTX_set1_groups_list(live_s,"X25519") && SSL_CTX_set1_groups_list(live_c,"X25519"));
    SSL *live[2]={0};
    hs(live_s,live_c,"X25519","ecdsa_secp256r1_sha256","established before load",live);
    CHECK(!OSSL_PROVIDER_available(lib,"tls-provider"));
    OSSL_PROVIDER *t=OSSL_PROVIDER_load(lib,"tls-provider"); CHECK(t);
    EVP_KEM *kem=EVP_KEM_fetch(lib,"XOR", "provider=tls-provider");
    EVP_SIGNATURE *sig=EVP_SIGNATURE_fetch(lib,"xorhmacsig","provider=tls-provider");
    printf("provider=loaded EVP KEM=%s EVP signature=%s\n",kem?"found":"missing",sig?"found":"missing");
    CHECK(kem && sig);
    SSL_CTX *cs1=ctx(lib),*cc1=ctx(lib),*ss1=ctx(lib),*sc1=ctx(lib);
    int g0=SSL_CTX_set1_groups_list(cc0,"xorkemgroup");
    ERR_clear_error();
    int a0=SSL_CTX_set1_sigalgs_list(cc0,"xorhmacsig");
    ERR_clear_error();
    int g1=SSL_CTX_set1_groups_list(cc1,"xorkemgroup");
    int a1=SSL_CTX_set1_sigalgs_list(sc1,"xorhmacsig");
    printf("old_ctx group=%d sigalg=%d; new_ctx group=%d sigalg=%d\n",g0,a0,g1,a1);
    CHECK(g0==0 && a0==0 && g1==1 && a1==1);
    CHECK(SSL_CTX_set1_groups_list(cs0,"X25519MLKEM768")
        && SSL_CTX_set1_groups_list(cc0,"X25519MLKEM768"));
    cred(cs0,cc0,xc,ec);
    hs(cs0,cc0,"X25519MLKEM768","ecdsa_secp256r1_sha256","old_ctx real hybrid",NULL);
    EVP_PKEY *xs=makekey(lib,"xorhmacsig");
    X509 *xt=makecert(lib,xs,EVP_sha1());
    cred(cs1,cc1,xc,ec); cred(ss1,sc1,xt,xs);
    CHECK(SSL_CTX_set1_groups_list(cs0,"X25519") && SSL_CTX_set1_groups_list(cc0,"X25519"));
    CHECK(SSL_CTX_set1_groups_list(cs1,"xorkemgroup"));
    CHECK(SSL_CTX_set1_groups_list(ss1,"X25519") && SSL_CTX_set1_groups_list(sc1,"X25519"));
    CHECK(SSL_CTX_set1_sigalgs_list(ss1,"xorhmacsig"));
    hs(cs0,cc0,"X25519","ecdsa_secp256r1_sha256","old_ctx builtin",NULL);
    hs(cs1,cc1,"xorkemgroup","ecdsa_secp256r1_sha256","new_ctx test group",NULL);
    hs(ss1,sc1,"X25519","xorhmacsig","new_ctx test signature",NULL);
    payload(live[0],live[1]);
    CHECK(!strcasecmp(SSL_get0_group_name(live[1]),"x25519"));
    printf("original connection after new contexts: group=%s application=OK\n",SSL_get0_group_name(live[1]));
    SSL_free(live[0]); SSL_free(live[1]); SSL_CTX_free(live_s); SSL_CTX_free(live_c);
    SSL_CTX_free(cs0);SSL_CTX_free(cc0);SSL_CTX_free(cs1);SSL_CTX_free(cc1);SSL_CTX_free(ss1);SSL_CTX_free(sc1);
    EVP_KEM_free(kem);EVP_SIGNATURE_free(sig);X509_free(xc);X509_free(xt);EVP_PKEY_free(ec);EVP_PKEY_free(xs);
    OSSL_PROVIDER_unload(t);OSSL_PROVIDER_unload(d);OSSL_LIB_CTX_free(lib);
    return 0;
}
