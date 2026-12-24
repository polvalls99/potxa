// Inferència de la xarxa que compta cartes. Es compila a WebAssembly (SIMD); vegeu ai/build.sh
#include <stdint.h>
void*memset(void*,int,unsigned long);void*memcpy(void*restrict,const void*restrict,unsigned long);
#define MAXP 220000
#define N 384 // costat de la imatge
#define OUT 7 // centre visible + centre, llargada, amplada i angle de la carta sencera
#define EW 64
#define EH 96
#define EK 16 // empremta: la carta en 6×4 zones; de cada una, EK nombres i un pes que diu si es veu bé
#define EZ 24
#define ED (EZ*(EK+1))
#define BIG 1024
static float W[MAXP],W2[MAXP]; static const float*w; static unsigned char big[BIG*BIG*4];
static float IN[3*N*N], buf[40*1024*1024/4]; static int top;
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
  return o; }

// ——— L'empremta. crop() retalla la carta dreta de la imatge gran i li treu el color de la llum i el contrast.
static float C[2][3*EW*EH],E[2][ED];
static float* ds2(float*x,int ci,int co,int*H,int*V,int k,int st){ int h=*H,v=*V,oh=(h+st-1)/st,ov=(v+st-1)/st,n=oh*ov; float*d=al(ci*n); const float*f=w; w+=ci*k*k; const float*b=w; w+=ci;
  for(int c=0;c<ci;c++){ float*q=d+c*n; for(int i=0;i<n;i++) q[i]=b[c]; plane(x+c*h*v,h,v,q,k,st,f+c*k*k); } relu(d,ci*n);
  float*o=point(d,ci,co,n,1); if(ci==co&&st==1) for(int i=0;i<co*n;i++) o[i]+=x[i]; *H=oh; *V=ov; return o; }
__attribute__((export_name("weights2"))) float* weights2(void){return W2;}
__attribute__((export_name("image"))) unsigned char* image(void){return big;}
__attribute__((export_name("crop"))) void crop(float cx,float cy,float ux,float uy,float L,float Wd){ // centre i mides en píxels; (ux,uy) és l'eix llarg
  float sy=L/.96f/EH,sx=Wd/.936f/EW,vx=uy,vy=-ux; int k=(int)(sy+.6f); if(k<1)k=1; if(k>5)k=5; float*o=C[0]; const int n=EW*EH;
  for(int j=0;j<EH;j++) for(int i=0;i<EW;i++){ float r=0,g=0,b=0; for(int a=0;a<k;a++) for(int c=0;c<k;c++){ float h=(j+(a+.5f)/k-EH/2)*sy,t=(i+(c+.5f)/k-EW/2)*sx,x=cx+ux*h+vx*t-.5f,y=cy+uy*h+vy*t-.5f;
      if(k>1){ int X=(int)(x+.5f),Y=(int)(y+.5f); X=X<0?0:X>BIG-1?BIG-1:X; Y=Y<0?0:Y>BIG-1?BIG-1:Y; const unsigned char*p=big+(Y*BIG+X)*4; r+=p[0]; g+=p[1]; b+=p[2]; }
      else { x=x<0?0:x>BIG-1.01f?BIG-1.01f:x; y=y<0?0:y>BIG-1.01f?BIG-1.01f:y; int X=(int)x,Y=(int)y; float fx=x-X,fy=y-Y; const unsigned char*p=big+(Y*BIG+X)*4,*q=p+BIG*4;
        #define BL(c) ((p[c]*(1-fx)+p[c+4]*fx)*(1-fy)+(q[c]*(1-fx)+q[c+4]*fx)*fy)
        r+=BL(0); g+=BL(1); b+=BL(2); } }
    int z=j*EW+i; o[z]=b; o[n+z]=g; o[2*n+z]=r; }
  float s=0; for(int c=0;c<3;c++){ float m=0,*q=o+c*n; for(int i=0;i<n;i++) m+=q[i]; m/=n; for(int i=0;i<n;i++){ q[i]-=m; s+=q[i]*q[i]; } }
  s=1/(__builtin_sqrtf(s/(3*n))+.255f*k*k); for(int i=0;i<3*n;i++) o[i]*=s;
  for(int c=0;c<3;c++) for(int i=0;i<n;i++) C[1][c*n+i]=o[c*n+n-1-i]; } // i del revés
__attribute__((export_name("emb"))) float* emb(void){ static const unsigned char L[10][4]={{24,48,3,1},{48,80,3,2},{80,80,5,1},{80,80,3,1},{80,128,3,2},{128,128,5,1},{128,128,3,1},{128,160,3,2},{160,160,3,1},{160,160,3,1}};
  for(int t=0;t<2;t++){ top=0; w=W2; int H=EH,V=EW,oh=EH/2,ov=EW/2,n=oh*ov; float*x=al(24*n); const float*f=w; w+=3*24*9; const float*b=w; w+=24;
    for(int c=0;c<24;c++){ float*q=x+c*n; for(int i=0;i<n;i++) q[i]=b[c]; for(int i=0;i<3;i++) plane(C[t]+i*H*V,H,V,q,3,2,f+(c*3+i)*9); } relu(x,24*n); H=oh; V=ov;
    for(int i=0;i<10;i++) x=ds2(x,L[i][0],L[i][1],&H,&V,L[i][2],L[i][3]);
    x=point(x,160,EK+1,EZ,0); for(int z=0;z<EZ;z++){ float s=0,*e=E[t]+z*EK; for(int k=0;k<EK;k++){ e[k]=x[k*EZ+z]; s+=e[k]*e[k]; } s=1/(__builtin_sqrtf(s)+1e-9f); for(int k=0;k<EK;k++) e[k]*=s; E[t][EZ*EK+z]=x[EK*EZ+z]; } } // el pes surt sense la sigmoide
  return E[0]; }
void*memset(void*d,int v,unsigned long n){ unsigned char*p=d; while(n--)*p++=v; return d; }
void*memcpy(void*restrict d,const void*restrict s,unsigned long n){ unsigned char*p=d; const unsigned char*q=s; while(n--)*p++=*q++; return d; }
