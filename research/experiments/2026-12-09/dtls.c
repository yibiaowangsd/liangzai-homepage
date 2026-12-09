#include <openssl/ssl.h>
#include <openssl/err.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>

typedef struct {
    size_t n, bytes, max, hello_fragments, hello_total, next;
    size_t fragment_len[32];
} Wire;

static void need(int ok, const char *what) {
    if (ok) return;
    fprintf(stderr, "%s\n", what);
    ERR_print_errors_fp(stderr);
    exit(1);
}

static size_t u16(const unsigned char *p) { return (size_t)p[0] * 256 + p[1]; }
static size_t u24(const unsigned char *p) { return (size_t)p[0] * 65536 + (size_t)p[1] * 256 + p[2]; }

/* Observe only genuine cleartext hello records emitted by the local library. */
static void observe(Wire *w, const unsigned char *d, size_t n, unsigned type, size_t mtu) {
    need(n <= mtu, "emitted datagram exceeds configured payload MTU");
    w->n++;
    w->bytes += n;
    if (n > w->max) w->max = n;
    for (size_t i = 0; i + 13 <= n && d[i] == 22 && u16(d+i+3) == 0;) {
        size_t rec = u16(d+i+11);
        need(i+13+rec <= n, "clear record bounds");
        for (size_t j = i+13; j+12 <= i+13+rec;) {
            size_t len = u24(d+j+1), offset = u24(d+j+6), part = u24(d+j+9);
            need(j+12+part <= i+13+rec, "clear handshake bounds");
            if (d[j] == type) {
                if (!w->hello_fragments) w->hello_total = len;
                need(w->hello_fragments < 32 && len == w->hello_total &&
                     offset == w->next && offset+part <= len, "hello does not match simple in-order observation");
                w->fragment_len[w->hello_fragments++] = part;
                w->next += part;
            }
            j += 12+part;
        }
        i += 13+rec;
    }
}

static void relay(BIO *from, BIO *to, Wire *w, unsigned type, size_t mtu) {
    unsigned char buf[8192];
    size_t n;
    while (BIO_read_ex(from, buf, sizeof buf, &n)) {
        if (w) observe(w, buf, n, type, mtu);
        size_t out = 0;
        need(BIO_write_ex(to, buf, n, &out) && out == n, "write one whole datagram");
    }
    need(BIO_should_retry(from), "empty datagram queue");
}

static void step(SSL *s) {
    if (SSL_is_init_finished(s)) return;
    int r = SSL_do_handshake(s);
    if (r != 1) {
        int e = SSL_get_error(s, r);
        need(e == SSL_ERROR_WANT_READ || e == SSL_ERROR_WANT_WRITE, "handshake");
    }
}

static void app(SSL *from, SSL *to, BIO *a, BIO *b, unsigned char marker, size_t mtu) {
    unsigned char got = 0;
    need(SSL_write(from, &marker, 1) == 1, "write marker");
    relay(a,b,NULL,0,mtu);
    need(SSL_read(to,&got,1) == 1 && got == marker, "read marker");
}

static void print_fragments(Wire *w) {
    for (size_t i=0; i<w->hello_fragments; ++i)
        printf("%s%zu", i ? "+" : "", w->fragment_len[i]);
}

static void run(const char *group, size_t mtu, const char *cred) {
    SSL_CTX *sc = SSL_CTX_new(DTLS_server_method()), *cc = SSL_CTX_new(DTLS_client_method());
    need(sc && cc, "DTLS contexts");
    SSL_CTX *contexts[] = {sc,cc};
    for (size_t i=0;i<2;++i) {
        SSL_CTX *ctx=contexts[i];
        need(SSL_CTX_set_min_proto_version(ctx,DTLS1_3_VERSION)==1 &&
             SSL_CTX_set_max_proto_version(ctx,DTLS1_3_VERSION)==1, "force DTLS1.3");
        need(SSL_CTX_set1_groups_list(ctx,group)==1,"strict single group");
        need(SSL_CTX_set_ciphersuites(ctx,"TLS_AES_128_GCM_SHA256")==1,"suite");
        SSL_CTX_set_options(ctx,SSL_OP_NO_QUERY_MTU | SSL_OP_NO_TX_CERTIFICATE_COMPRESSION |
                                      SSL_OP_NO_RX_CERTIFICATE_COMPRESSION);
    }
    need(SSL_CTX_set_num_tickets(sc,0)==1,"disable tickets");
    char cert[64], key[64];
    snprintf(cert,sizeof cert,"%s.pem",cred);
    snprintf(key,sizeof key,"%s.key",cred);
    need(SSL_CTX_use_certificate_chain_file(sc,cert)==1 &&
         SSL_CTX_use_PrivateKey_file(sc,key,SSL_FILETYPE_PEM)==1 &&
         SSL_CTX_check_private_key(sc)==1,"test certificate");
    SSL_CTX_set_verify(cc,SSL_VERIFY_PEER,NULL);
    need(SSL_CTX_load_verify_locations(cc,cert,NULL)==1,"trust same local test cert");
    SSL *s=SSL_new(sc),*c=SSL_new(cc);
    BIO *sb=NULL,*cb=NULL,*sr=NULL,*cr=NULL;
    need(s && c && BIO_new_bio_dgram_pair(&sb,0,&sr,0)==1 &&
                   BIO_new_bio_dgram_pair(&cb,0,&cr,0)==1,"datagram BIO pairs");
    SSL_set_bio(s,sb,sb);
    SSL_set_bio(c,cb,cb);
    SSL_set_accept_state(s);
    SSL_set_connect_state(c);
    need(SSL_set_mtu(s,mtu)>0 && SSL_set_mtu(c,mtu)>0,"set DTLS datagram budget");
    need(SSL_set1_dnsname(c,"server.test")==1,"hostname check");
    Wire ch={0}, sh={0};
    for (int i=0;i<40 && !(SSL_is_init_finished(c) && SSL_is_init_finished(s));++i) {
        step(c); relay(cr,sr,&ch,1,mtu);
        step(s); relay(sr,cr,&sh,2,mtu);
    }
    need(SSL_is_init_finished(c) && SSL_is_init_finished(s), "completed both peers");
    need(SSL_get0_peer_certificate(c)!=NULL && SSL_get_verify_result(c)==X509_V_OK,"verified test peer");
    int snid=0;
    need(SSL_get_peer_signature_type_nid(c,&snid)==1 &&
         snid==(!strcmp(cred,"mldsa") ? NID_ML_DSA_65 : NID_X9_62_id_ecPublicKey), "peer CertificateVerify signature type");
    need(!strcmp(SSL_get_version(c),"DTLSv1.3") && !strcmp(SSL_get_version(s),"DTLSv1.3"),"protocol");
    const char *cg=SSL_get0_group_name(c),*sg=SSL_get0_group_name(s);
    need(cg && sg && !strcasecmp(cg,group) && !strcasecmp(sg,group),"group on both peers");
    need(ch.next && ch.next==ch.hello_total && sh.next && sh.next==sh.hello_total,"complete parsed hellos");
    app(c,s,cr,sr,0x43,mtu);
    app(s,c,sr,cr,0x53,mtu);
    printf("%s,%s,%zu,%zu,%zu,",cred,group,mtu,ch.hello_total,ch.hello_fragments);
    print_fragments(&ch);
    printf(",%zu,%zu,",sh.hello_total,sh.hello_fragments);
    print_fragments(&sh);
    printf(",%zu,%zu,%zu,%zu,%zu,%zu\n",ch.n,sh.n,ch.bytes,sh.bytes,ch.max,sh.max);
    SSL_free(c); SSL_free(s); BIO_free(cr); BIO_free(sr); SSL_CTX_free(cc); SSL_CTX_free(sc);
}

int main(void) {
    fprintf(stderr,"%s\n",OpenSSL_version(OPENSSL_VERSION));
    puts("cert,group,mtu,ch_body,ch_parts,ch_part_bytes,sh_body,sh_parts,sh_part_bytes,c2s_datagrams,s2c_datagrams,c2s_bytes,s2c_bytes,c2s_max,s2c_max");
    size_t mtus[]={1452,1400,1399,1232,1200,1199,900,576};
    const char *groups[]={"X25519","X25519MLKEM768"}, *certs[]={"ecdsa","mldsa"};
    for (size_t t=0;t<2;t++)
        for (size_t j=0;j<sizeof mtus / sizeof mtus[0];j++)
            for (size_t g=0;g<2;g++)
                run(groups[g],mtus[j],certs[t]);
}
