// Inferència de la xarxa que compta cartes. Es compila a WebAssembly (SIMD); vegeu ai/build.sh
#include <stdint.h>
void*memset(void*,int,unsigned long);void*memcpy(void*restrict,const void*restrict,unsigned long);
#define MAXP 200000
#define N 384 // costat de la imatge
#define OUT 7 // mapa de centres + 6 classes
static float W[MAXP]; static const float*w;
static float IN[3*N*N], buf[40*1024*1024/4]; static int top; static float*geo; // geo: mida, cos i sin de l'angle doble
static float*al(int n){ float*p=buf+top; top+=(n+15)&~15; return p; }
__attribute__((export_name("weights"))) float* weights(void){return W;}
__attribute__((export_name("input"))) float* input(void){return IN;}
static void relu(float*restrict x,int n){ for(int i=0;i<n;i++) x[i]=x[i]>0?x[i]:0; }
static float pad[(N+4)*(N+4)];
// convolució k×k d'un pla sobre un altre (acumula)
static void plane(const float*restrict s,int H,int WW,float*restrict d,int k,int st,const float*restrict f){
  int p=k/2,PW=WW+2*p; memset(pad,0,sizeof(float)*(H+2*p)*PW);
  for(int y=0;y<H;y++) memcpy(pad+(y+p)*PW+p,s+y*WW,WW*sizeof(float));
  int oh=(H+st-1)/st,ow=(WW+st-1)/st;
  for(int y=0;y<oh;y++){ float*restrict o=d+y*ow;
    for(int j=0;j<k;j++) for(int i=0;i<k;i++){ float c=f[j*k+i]; const float*restrict r=pad+(y*st+j)*PW+i;
      if(st==1) for(int x=0;x<ow;x++) o[x]+=c*r[x]; else for(int x=0;x<ow;x++) o[x]+=c*r[x*2]; } } }
static float* conv(const float*x,int ci,int co,int H,int k,int st){ int oh=(H+st-1)/st,n=oh*oh; float*o=al(co*n);
  const float*f=w; w+=ci*co*k*k; const float*b=w; w+=co;
  for(int c=0;c<co;c++){ float*q=o+c*n; for(int i=0;i<n;i++) q[i]=b[c]; for(int i=0;i<ci;i++) plane(x+i*H*H,H,H,q,k,st,f+(c*ci+i)*k*k); } relu(o,co*n); return o; }
static float* point(const float*restrict x,int ci,int co,int n,int act){ float*restrict o=al(co*n); const float*f=w; w+=ci*co; const float*b=w; w+=co;
  for(int t=0;t<n;t+=1024){ int m=n-t<1024?n-t:1024;
    for(int c=0;c<co;c++){ float*restrict q=o+c*n+t; const float*g=f+c*ci; for(int i=0;i<m;i++) q[i]=b[c]; int k=0;
      for(;k+3<ci;k+=4){ const float*restrict r0=x+k*n+t,*restrict r1=r0+n,*restrict r2=r1+n,*restrict r3=r2+n; float a=g[k],e=g[k+1],h=g[k+2],l=g[k+3]; for(int i=0;i<m;i++) q[i]+=a*r0[i]+e*r1[i]+h*r2[i]+l*r3[i]; }
      for(;k<ci;k++){ const float*restrict r=x+k*n+t; float a=g[k]; for(int i=0;i<m;i++) q[i]+=a*r[i]; } } }
  if(act) relu(o,co*n); return o; }
static float* ds(float*x,int ci,int co,int H,int k,int st){ int oh=(H+st-1)/st,n=oh*oh; float*d=al(ci*n); const float*f=w; w+=ci*k*k; const float*b=w; w+=ci;
  for(int c=0;c<ci;c++){ float*q=d+c*n; for(int i=0;i<n;i++) q[i]=b[c]; plane(x+c*H*H,H,H,q,k,st,f+c*k*k); } relu(d,ci*n);
  float*o=point(d,ci,co,n,1); if(ci==co&&st==1) for(int i=0;i<co*n;i++) o[i]+=x[i]; return o; }
static void addup(float*restrict a,const float*restrict b,int c,int H){ int h=H/2; for(int k=0;k<c;k++) for(int y=0;y<H;y++) for(int x=0;x<H;x++) a[(k*H+y)*H+x]+=b[(k*h+y/2)*h+x/2]; }
__attribute__((export_name("run"))) float* run(void){ top=0; w=W; float*x=conv(IN,3,16,N,3,2);
  float*a=ds(x,16,40,N/2,3,2); a=ds(a,40,40,N/4,3,1); a=ds(a,40,40,N/4,5,1);
  float*b=ds(a,40,80,N/4,3,2); b=ds(b,80,80,N/8,5,1); b=ds(b,80,80,N/8,5,1);
  float*c=ds(b,80,128,N/8,3,2); c=ds(c,128,128,N/16,5,1); c=ds(c,128,128,N/16,5,1); c=ds(c,128,128,N/16,5,1);
  float*u=point(c,128,80,N/16*(N/16),1); addup(b,u,80,N/8); b=ds(b,80,80,N/8,5,1); b=ds(b,80,80,N/8,3,1);
  u=point(b,80,40,N/8*(N/8),1); addup(a,u,40,N/4); a=ds(a,40,40,N/4,5,1); a=ds(a,40,40,N/4,3,1); a=ds(a,40,40,N/4,3,1);
  float*o=point(a,40,OUT,N/4*(N/4),0);
  float*g=ds(a,40,48,N/4,5,1); g=ds(g,48,48,N/4,5,1); geo=point(g,48,3,N/4*(N/4),0); return o; }
__attribute__((export_name("geom"))) float* geom(void){return geo;}
void*memset(void*d,int v,unsigned long n){ unsigned char*p=d; while(n--)*p++=v; return d; }
void*memcpy(void*restrict d,const void*restrict s,unsigned long n){ unsigned char*p=d; const unsigned char*q=s; while(n--)*p++=*q++; return d; }
