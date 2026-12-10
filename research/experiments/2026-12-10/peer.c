/* Loopback interoperability harness; compile separately for each library. */
#include <arpa/inet.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <unistd.h>
#ifdef WOLF
#include <wolfssl/options.h>
#include <wolfssl/ssl.h>
#else
#include <openssl/ssl.h>
#include <openssl/err.h>
#endif
#define CHECK(e) do { if (!(e)) { fprintf(stderr,"failed: %s\n",#e); goto done; } } while (0)
static struct sockaddr_in loop(int port) {
    struct sockaddr_in a={.sin_family=AF_INET,.sin_port=htons(port)};
    a.sin_addr.s_addr=htonl(INADDR_LOOPBACK); return a;
}
int main(int argc,char **argv) {
    if(argc!=8) return 2;
    int server=!strcmp(argv[1],"server"), hybrid=!strcmp(argv[5],"hybrid");
    int fd=socket(AF_INET,SOCK_DGRAM,0), mtu=atoi(argv[4]), ret=1;
    struct sockaddr_in here=loop(atoi(argv[2])), proxy=loop(atoi(argv[3]));
    const char *actual=NULL;
    char b[1];
#ifdef WOLF
    WOLFSSL_CTX *ctx=NULL; WOLFSSL *s=NULL;
    int n, gid=hybrid?WOLFSSL_X25519MLKEM768:WOLFSSL_ECC_X25519;
#else
    const char *group=hybrid?"X25519MLKEM768":"X25519";
    SSL_CTX *ctx=NULL; SSL *s=NULL; BIO *bio=NULL;
#endif
    CHECK(fd>=0 && bind(fd,(struct sockaddr*)&here,sizeof(here))==0);
#ifdef WOLF
    CHECK(wolfSSL_Init()==WOLFSSL_SUCCESS);
    CHECK((ctx=wolfSSL_CTX_new(server?wolfDTLSv1_3_server_method():wolfDTLSv1_3_client_method())));
    CHECK(wolfSSL_CTX_set_groups(ctx,&gid,1)==WOLFSSL_SUCCESS);
    if(server) {
        CHECK(wolfSSL_CTX_use_certificate_file(ctx,argv[6],WOLFSSL_FILETYPE_PEM)==WOLFSSL_SUCCESS);
        CHECK(wolfSSL_CTX_use_PrivateKey_file(ctx,argv[7],WOLFSSL_FILETYPE_PEM)==WOLFSSL_SUCCESS);
    } else {
        CHECK(wolfSSL_CTX_load_verify_locations(ctx,argv[6],NULL)==WOLFSSL_SUCCESS);
        wolfSSL_CTX_set_verify(ctx,WOLFSSL_VERIFY_PEER,NULL);
    }
    CHECK((s=wolfSSL_new(ctx)));
    CHECK(wolfSSL_set_cipher_list(s,"TLS13-AES128-GCM-SHA256")==WOLFSSL_SUCCESS);
    CHECK(wolfSSL_set_fd(s,fd)==WOLFSSL_SUCCESS);
    CHECK(wolfSSL_dtls_set_peer(s,&proxy,sizeof(proxy))==WOLFSSL_SUCCESS);
    CHECK(wolfSSL_dtls_set_mtu(s,mtu)==WOLFSSL_SUCCESS);
    if(server) {
        CHECK(wolfSSL_send_hrr_cookie(s,NULL,0)==WOLFSSL_SUCCESS);
        CHECK(wolfSSL_dtls13_allow_ch_frag(s,1)==WOLFSSL_SUCCESS);
        n=wolfSSL_accept(s);
    } else {
        CHECK(wolfSSL_check_domain_name(s,"server.test")==WOLFSSL_SUCCESS);
        CHECK(wolfSSL_UseKeyShare(s,gid)==WOLFSSL_SUCCESS);
        n=wolfSSL_connect(s);
    }
    if(n!=WOLFSSL_SUCCESS) fprintf(stderr,"wolf error %d\n",wolfSSL_get_error(s,n));
    CHECK(n==WOLFSSL_SUCCESS);
    actual=wolfSSL_get_curve_name(s);
    CHECK(!strcmp(wolfSSL_get_version(s),"DTLSv1.3"));
    if(server) { CHECK(wolfSSL_read(s,b,1)==1&&b[0]=='Q'); CHECK(wolfSSL_write(s,"A",1)==1); }
    else { CHECK(wolfSSL_write(s,"Q",1)==1); CHECK(wolfSSL_read(s,b,1)==1&&b[0]=='A'); }
#else
    CHECK(!server);
    CHECK((ctx=SSL_CTX_new(DTLS_client_method())));
    CHECK(SSL_CTX_set_min_proto_version(ctx,DTLS1_3_VERSION)&&SSL_CTX_set_max_proto_version(ctx,DTLS1_3_VERSION));
    CHECK(SSL_CTX_set_ciphersuites(ctx,"TLS_AES_128_GCM_SHA256"));
    CHECK(SSL_CTX_set1_groups_list(ctx,group));
    SSL_CTX_set_options(ctx,SSL_OP_NO_QUERY_MTU);
    CHECK(SSL_CTX_load_verify_locations(ctx,argv[6],NULL)==1);
    SSL_CTX_set_verify(ctx,SSL_VERIFY_PEER,NULL);
    CHECK(connect(fd,(struct sockaddr*)&proxy,sizeof(proxy))==0);
    CHECK((bio=BIO_new_dgram(fd,BIO_NOCLOSE)));
    CHECK(BIO_ctrl_set_connected(bio,&proxy)>0);
    CHECK((s=SSL_new(ctx)));
    SSL_set_bio(s,bio,bio); bio=NULL;
    CHECK(SSL_set_mtu(s,mtu)>0);
    CHECK(SSL_set1_dnsname(s,"server.test")==1);
    CHECK(SSL_connect(s)==1);
    CHECK(SSL_get_verify_result(s)==X509_V_OK);
    CHECK(SSL_version(s)==DTLS1_3_VERSION);
    actual=SSL_get0_group_name(s);
    CHECK(SSL_write(s,"Q",1)==1); CHECK(SSL_read(s,b,1)==1&&b[0]=='A');
#endif
    printf("OK version=DTLS1.3 group=%s app=%c\n",actual?actual:"not-reported",server?'Q':'A');
    ret=0;
done:
#ifdef WOLF
    wolfSSL_free(s); wolfSSL_CTX_free(ctx);
#else
    if(ret) ERR_print_errors_fp(stderr);
    SSL_free(s); BIO_free(bio); SSL_CTX_free(ctx);
#endif
    if(fd>=0) close(fd);
    return ret;
}
