#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <openssl/evp.h>
#include <openssl/err.h>
#include <openssl/params.h>
#define CK(x) do { if (!(x)) { fprintf(stderr,"line %d: %s\n",__LINE__,#x); ERR_print_errors_fp(stderr); exit(1); } } while (0)
static void shake(const unsigned char *p,size_t n,unsigned char out[64]){
  EVP_MD_CTX *m=EVP_MD_CTX_new(); CK(m && EVP_DigestInit_ex(m, EVP_shake256(),NULL)>0);
  CK(EVP_DigestUpdate(m,p,n)>0 && EVP_DigestFinalXOF(m,out,64)>0);
  EVP_MD_CTX_free(m);
}
static void representative(EVP_PKEY *k,const unsigned char *ctx,size_t nc,const unsigned char *msg,size_t nm,unsigned char out[64],int chunked){
  unsigned char pk[2592],tr[64],head[]={0,(unsigned char)nc}; size_t np=sizeof(pk);
  CK(nc<=255 && EVP_PKEY_get_raw_public_key(k,pk,&np)>0); shake(pk,np,tr);
  EVP_MD_CTX *m=EVP_MD_CTX_new(); CK(m && EVP_DigestInit_ex(m, EVP_shake256(),NULL)>0);
  CK(EVP_DigestUpdate(m,tr,64)>0 && EVP_DigestUpdate(m,head,2)>0 && EVP_DigestUpdate(m,ctx,nc)>0);
  if(chunked){for(size_t i=0;i<nm;i++){CK(EVP_DigestUpdate(m,msg+i,1)>0);}}else{CK(EVP_DigestUpdate(m,msg,nm)>0);}
  CK(EVP_DigestFinalXOF(m,out,64)>0); EVP_MD_CTX_free(m);
}
static int op(EVP_PKEY *k,int sign,int mu,int enc,unsigned char *ctx,size_t nc,const unsigned char *in,size_t ni,unsigned char *sig,size_t *ns){
  EVP_PKEY_CTX *p=EVP_PKEY_CTX_new_from_pkey(NULL,k,"provider=default");CK(p);
  int det=1; OSSL_PARAM par[5]; size_t j=0;
  if(nc)par[j++]=OSSL_PARAM_construct_octet_string("context-string",ctx,nc);
  if(mu)par[j++]=OSSL_PARAM_construct_int("mu",&mu);
  if(!enc)par[j++]=OSSL_PARAM_construct_int("message-encoding",&enc);
  if(sign)par[j++]=OSSL_PARAM_construct_int("deterministic",&det);
  par[j]=OSSL_PARAM_construct_end();
  EVP_SIGNATURE *alg=EVP_SIGNATURE_fetch(NULL,EVP_PKEY_get0_type_name(k),"provider=default"); CK(alg);
  CK((sign?EVP_PKEY_sign_message_init(p,alg,par):EVP_PKEY_verify_message_init(p,alg,par))>0); EVP_SIGNATURE_free(alg);
  int rc=sign?EVP_PKEY_sign(p,sig,ns,in,ni):EVP_PKEY_verify(p,sig,*ns,in,ni);
  EVP_PKEY_CTX_free(p); return rc;
}
int main(void){
  const char *names[]={"ML-DSA-44","ML-DSA-65","ML-DSA-87"}; size_t sizes[]={2420,3309,4627};
  unsigned char ctx[]="receipt-v1", other[]="receipt-v2", msg[]="release:offline-fixture", wrong[]="release:other-fixture";
  unsigned char m[64],ref[64],stale[64],raw[64],h[64],ph[2+sizeof(ctx)-1+11+64],a[4627],b[4627],s[4627];
  const unsigned char sha512oid[]={0x06,0x09,0x60,0x86,0x48,0x01,0x65,0x03,0x04,0x02,0x03};
  size_t nc=sizeof(ctx)-1,nm=sizeof(msg)-1;
  printf("%s / provider=default\n",OpenSSL_version(OPENSSL_VERSION));
  for(size_t i=0;i<3;i++){
    for(int j=0;j<4;j++){
      EVP_PKEY *old=EVP_PKEY_Q_keygen(NULL,"provider=default",names[i]), *cur=EVP_PKEY_Q_keygen(NULL,"provider=default",names[i]); CK(old&&cur);
      size_t na=sizeof(a),nb=sizeof(b),ns=sizeof(s);
      representative(cur,ctx,nc,msg,nm,m,1);
      representative(cur,ctx,nc,msg,nm,ref,0);
      representative(old,ctx,nc,msg,nm,stale,1); shake(msg,nm,raw);
      CK(!memcmp(m,ref,64) && memcmp(m,stale,64));
      CK(op(cur,1,0,1,ctx,nc,msg,nm,a,&na)==1);
      CK(op(cur,1,1,1,NULL,0,m,64,b,&nb)==1);
      CK(na==sizes[i] && nb==na && !memcmp(a,b,na));
      CK(op(cur,0,0,1,ctx,nc,msg,nm,b,&nb)==1);
      CK(op(cur,0,0,1,other,nc,msg,nm,b,&nb)==0);
      CK(op(cur,0,0,1,ctx,nc,wrong,sizeof(wrong)-1,b,&nb)==0);
      CK(op(cur,1,1,1,NULL,0,stale,64,s,&ns)==1);
      CK(op(cur,0,1,1,NULL,0,stale,64,s,&ns)==1);
      CK(op(cur,0,0,1,ctx,nc,msg,nm,s,&ns)==0);
      CK(op(old,0,0,1,ctx,nc,msg,nm,s,&ns)==0);
      ns=sizeof(s);
      CK(op(cur,1,1,1,NULL,0,raw,64,s,&ns)==1);
      CK(op(cur,0,0,1,ctx,nc,msg,nm,s,&ns)==0);
      unsigned int nh=0; CK(EVP_Digest(msg,nm,h,&nh,EVP_sha512(),NULL)>0 && nh==64);
      ph[0]=1;ph[1]=(unsigned char)nc;memcpy(ph+2,ctx,nc);memcpy(ph+2+nc,sha512oid,11);memcpy(ph+2+nc+11,h,64);
      ns=sizeof(s);
      CK(op(cur,1,0,0,NULL,0,ph,sizeof(ph),s,&ns)==1);
      CK(op(cur,0,0,0,NULL,0,ph,sizeof(ph),s,&ns)==1);
      CK(op(cur,0,0,1,ctx,nc,msg,nm,s,&ns)==0);
      CK(op(cur,0,0,0,NULL,0,ph,sizeof(ph),a,&na)==0);
      EVP_PKEY_free(old);EVP_PKEY_free(cur);
    }
    printf("%s %zu B, 4/4: chunked==batch; pure==external; wrong context/message rejected; stale mu API-only success; bare digest rejected by pure; HashML-DSA separate\n",names[i],sizes[i]);
  }
  return 0;
}
