#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>
#include <openssl/ssl.h>
#include <openssl/err.h>

#define OK(x) do { if (!(x)) { fprintf(stderr, "line %d: %s\n", __LINE__, #x); ERR_print_errors_fp(stderr); exit(1); } } while (0)
#define HY "X25519MLKEM768"
#define CL "X25519"
#define BOTH HY ":" CL
enum { HY_ID=0x11ec, CL_ID=0x001d };
struct evidence { unsigned hello, share, psk, certverify; int group; };
static unsigned u16(const unsigned char *p) { return ((unsigned)p[0]<<8) | p[1]; }

/* Client's incoming complete TLS handshake messages; not a packet capture. */
static void observe(int out, int version, int type, const void *buf,
                    size_t n, SSL *s, void *arg)
{
    (void)version; (void)s;
    struct evidence *e = arg;
    const unsigned char *p = buf;
    if (out || type != SSL3_RT_HANDSHAKE || n < 4) return;
    if (p[0] == SSL3_MT_CERTIFICATE_VERIFY) { ++e->certverify; return; }
    if (p[0] != SSL3_MT_SERVER_HELLO) return;
    /* RFC 9846 ServerHello layout and HRR sentinel random. No HRR expected. */
    static const unsigned char hrr[] = {0xcf,0x21,0xad,0x74,0xe5,0x9a,0x61,0x11,
       0xbe,0x1d,0x8c,0x02,0x1e,0x65,0xb8,0x91,0xc2,0xa2,0x11,0x16,0x7a,0xbb,
       0x8c,0x5e,0x07,0x9e,0x09,0xe2,0xc8,0xa8,0x33,0x9c};
    OK(n>=44 && n-4==(((size_t)p[1]<<16)|u16(p+2)) && memcmp(p+6,hrr,32));
    OK(++e->hello==1);
    size_t i = 39u+p[38]+3u;
    OK(i+2<=n && i+2+u16(p+i)==n);
    i+=2;
    while (i<n) {
        OK(i+4<=n);
        unsigned ext=u16(p+i), size=u16(p+i+2);
        i+=4; OK(i+size<=n);
        if (ext==51) {
            OK(++e->share==1 && size>=4 && size==4u+u16(p+i+2));
            e->group=(int)u16(p+i);
        }
        if (ext==41) OK(++e->psk==1 && size==2 && u16(p+i)==0);
        i+=size;
    }
}

static void step(SSL *s, int *done)
{
    if (*done) return;
    ERR_clear_error();
    int r=SSL_do_handshake(s);
    if (r==1) { *done=1; return; }
    int e=SSL_get_error(s,r);
    OK(e==SSL_ERROR_WANT_READ || e==SSL_ERROR_WANT_WRITE);
}
static const char *group_name(int id)
{
    return id==HY_ID?HY:id==CL_ID?CL:"none";
}
static SSL_SESSION *run(SSL_CTX *cc, SSL_CTX *sc, const char *label,
                 const char *groups, SSL_SESSION *ticket, int forced_psk,
                 int new_group, int reported_group, int log)
{
    struct evidence e={0};
    SSL *c=SSL_new(cc), *s=SSL_new(sc);
    BIO *a,*b;
    OK(c && s && SSL_set1_host(c,"resume.test") && BIO_new_bio_pair(&a,0,&b,0));
    SSL_set_bio(c,a,a); SSL_set_bio(s,b,b);
    SSL_set_connect_state(c); SSL_set_accept_state(s);
    OK(SSL_set1_groups_list(c,groups) && SSL_set1_groups_list(s,groups));
    if (forced_psk)
        SSL_set_options(s,SSL_OP_ALLOW_NO_DHE_KEX|SSL_OP_PREFER_NO_DHE_KEX);
    if (ticket) OK(SSL_set_session(c,ticket));
    SSL_set_msg_callback(c,observe); SSL_set_msg_callback_arg(c,&e);
    int cd=0,sd=0;
    for(int i=0;i<16 && (!cd || !sd);++i) { step(c,&cd); step(s,&sd); }
    OK(cd && sd && SSL_version(c)==TLS1_3_VERSION &&
       !strcmp(SSL_get_cipher_name(c),"TLS_AES_128_GCM_SHA256") &&
       SSL_get_verify_result(c)==X509_V_OK);
    OK(SSL_session_reused(c)==!!ticket && SSL_session_reused(s)==!!ticket);
    OK(e.hello==1 && e.psk==(unsigned)!!ticket && e.certverify==(unsigned)!ticket &&
       e.share==(unsigned)!!new_group && e.group==new_group);
    unsigned char ch=0;
    OK(SSL_write(c,"C",1)==1 && SSL_read(s,&ch,1)==1 && ch=='C');
    OK(SSL_write(s,"S",1)==1 && SSL_read(c,&ch,1)==1 && ch=='S');
    int cn=(int)SSL_get_negotiated_group(c), sn=(int)SSL_get_negotiated_group(s);
    const char *cname=SSL_get0_group_name(c), *sname=SSL_get0_group_name(s);
    const char *cnum=SSL_group_to_name(c,cn), *snum=SSL_group_to_name(s,sn);
    const char *expected=group_name(reported_group);
    OK(cname && sname && cnum && snum && cn==sn &&
       !strcasecmp(cname,expected) && !strcasecmp(sname,expected) &&
       !strcasecmp(cnum,expected) && !strcasecmp(snum,expected));
    if(log) printf("%s | %u | %s | %s | %s | %u | yes\n",label,e.psk,
                   group_name(e.group),cnum,cname,e.certverify);
    SSL_SESSION *ret=ticket?NULL:SSL_get1_session(c);
    if (!ticket) OK(ret && SSL_SESSION_is_resumable(ret) && SSL_SESSION_has_ticket(ret));
    OK(SSL_shutdown(c)==0 && SSL_shutdown(s)>=0 && SSL_shutdown(c)==1);
    SSL_free(c); SSL_free(s);
    return ret;
}
int main(int argc,char **argv)
{
    OK(argc==3);
    SSL_CTX *cc=SSL_CTX_new(TLS_client_method()), *sc=SSL_CTX_new(TLS_server_method());
    OK(cc && sc && SSL_CTX_set_min_proto_version(cc,TLS1_3_VERSION)
       && SSL_CTX_set_max_proto_version(cc,TLS1_3_VERSION)
       && SSL_CTX_set_min_proto_version(sc,TLS1_3_VERSION)
       && SSL_CTX_set_max_proto_version(sc,TLS1_3_VERSION));
    OK(SSL_CTX_set_ciphersuites(cc,"TLS_AES_128_GCM_SHA256") &&
       SSL_CTX_set_ciphersuites(sc,"TLS_AES_128_GCM_SHA256"));
    SSL_CTX_set_verify(cc,SSL_VERIFY_PEER,NULL);
    OK(SSL_CTX_load_verify_locations(cc,argv[1],NULL) &&
       SSL_CTX_use_certificate_file(sc,argv[1],SSL_FILETYPE_PEM) &&
       SSL_CTX_use_PrivateKey_file(sc,argv[2],SSL_FILETYPE_PEM) &&
       SSL_CTX_check_private_key(sc) && SSL_CTX_set_num_tickets(sc,1));
    SSL_CTX_set_options(cc,SSL_OP_ALLOW_NO_DHE_KEX);
    printf("%s\n",OpenSSL_version(OPENSSL_VERSION));
    puts("case | selected_psk | final_share | NID_to_name | name_getter | CertificateVerify | app_bidirectional");
    for(int i=0;i<10;i++) {
        SSL_SESSION *a=run(cc,sc,"full-hybrid",HY,NULL,0,HY_ID,HY_ID,i==0);
        SSL_SESSION *b=run(cc,sc,"issue-hybrid-b",HY,NULL,0,HY_ID,HY_ID,0);
        SSL_SESSION *c=run(cc,sc,"issue-hybrid-c",HY,NULL,0,HY_ID,HY_ID,0);
        SSL_SESSION *d=run(cc,sc,"full-classic",CL,NULL,0,CL_ID,CL_ID,i==0);
        run(cc,sc,"hybrid-ticket/new-hybrid",HY,a,0,HY_ID,HY_ID,i==0);
        run(cc,sc,"hybrid-ticket/psk-only",BOTH,b,1,0,HY_ID,i==0);
        run(cc,sc,"hybrid-ticket/new-classic",CL,c,0,CL_ID,CL_ID,i==0);
        run(cc,sc,"classic-ticket/psk-only",BOTH,d,1,0,CL_ID,i==0);
        SSL_SESSION_free(a); SSL_SESSION_free(b); SSL_SESSION_free(c); SSL_SESSION_free(d);
    }
    puts("10 iterations passed: 40 independent ticket issuances, 40 resumptions, both endpoint getters matched in every case.");
    SSL_CTX_free(cc); SSL_CTX_free(sc);
    return 0;
}
