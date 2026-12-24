# Lots per ensenyar a reconèixer cartes: una baralla sencera (48) i, de cada carta, dues vistes: la mostra i la que passa per davant de la càmera.
import cv2,numpy as np,math
from gen import R,col,noise
import gen3
from gen3 import DECK,CW,CH,pip,put,POS,pcrop,SK
cv2.setNumThreads(1); EW,EH=64,96
POL=list(np.load('/tmp/pol/pol.npy'))
RK=[1,2,3,4,5,6,7,8,9,10,11,12]
def hue(im,d,s=1.):
    h=cv2.cvtColor(im,cv2.COLOR_BGR2HSV).astype(np.int16); h[...,0]=(h[...,0]+d)%180; h[...,1]=np.clip(h[...,1]*s,0,255); return cv2.cvtColor(h.astype(np.uint8),cv2.COLOR_HSV2BGR)
def ink(r,im): # com una impressió: poques tintes, vives i amb contorn
    im=im.clip(0,255).astype(np.uint8); n=int(r.integers(3,8)); q=255/n; b=cv2.bilateralFilter(im,5,40,5) if r.random()<.5 else cv2.GaussianBlur(im,(3,3),0); g=cv2.cvtColor(b,cv2.COLOR_BGR2GRAY); lo,hi=np.percentile(g,(3,97)); b=np.clip((b.astype(np.float32)-lo)*255/max(20,hi-lo),0,255)
    b=(np.round(b/q)*q).clip(0,255).astype(np.uint8); b=hue(b,int(r.integers(0,180)) if r.random()<.6 else 0,r.uniform(1,3)); 
    if r.random()<.6: e=cv2.dilate((cv2.Canny(g,60,140)),np.ones((2,2),np.uint8)); b[e>0]=(35,25,30)
    return b
def blob(r,w,h,n=None):
    m=np.zeros((h,w),np.float32); t=r.random()
    if t<.5:
        for _ in range(n or int(r.integers(2,7))): cv2.ellipse(m,(int(w*r.uniform(.25,.75)),int(h*r.uniform(.15,.85))),(max(1,int(w*r.uniform(.12,.4))),max(1,int(h*r.uniform(.08,.32)))),r.uniform(0,180),0,360,1.,-1,cv2.LINE_AA)
    elif t<.8: # tros allargat i nuós, com un basto o una espasa
        p=np.stack([w*(.5+np.cumsum(r.normal(0,.07,7))),np.linspace(h*.04,h*.96,7)],1); ws=r.uniform(.1,.42,7)*w
        for i in range(6): cv2.line(m,tuple(int(v) for v in p[i]),tuple(int(v) for v in p[i+1]),1.,max(2,int(ws[i])),cv2.LINE_AA)
        for _ in range(int(r.integers(0,5))): i=r.integers(7); q=p[i]+r.normal(0,w*.3,2); cv2.line(m,tuple(int(v) for v in p[i]),tuple(int(v) for v in q),1.,max(1,int(w*.08)),cv2.LINE_AA)
    else: k=int(r.integers(3,9)); a=np.arange(2*k)*math.pi/k+r.uniform(0,3); d=.48*np.where(np.arange(2*k)%2,r.uniform(.45,1),1); cv2.fillPoly(m,[np.stack([w*(.5+d*np.cos(a)),h*(.5+d*np.sin(a))],1).astype(int)],1.,cv2.LINE_AA)
    if r.random()<.5: m=np.maximum(m,m[:,::-1])
    return m
def art(r,w,h):
    t=r.random()
    if t<.55: a=pcrop(r,w,h)
    elif t<.75: d=DECK[r.integers(len(DECK))]; y,x=int(r.uniform(.1,.4)*CH),int(r.uniform(.1,.35)*CW); a=cv2.resize(d[y:y+int(CH*.45),x:x+int(CW*.5)],(w,h))
    else:
        a=np.empty((h,w,3),np.float32); a[:]=col(r,0,255)
        for _ in range(int(r.integers(5,16))): c=tuple(float(v) for v in col(r,0,255)); cv2.ellipse(a,(int(r.uniform(0,w)),int(r.uniform(0,h))),(max(1,int(w*r.uniform(.03,.35))),max(1,int(h*r.uniform(.03,.25)))),r.uniform(0,180),0,360,c,-1 if r.random()<.6 else max(1,int(w*.04)),cv2.LINE_AA)
        if r.random()<.5: a=(a+a[:,::-1])/2 if r.random()<.3 else np.where(np.arange(w)[None,:,None]<w//2,a,a[:,::-1])
    a=ink(r,a) if t>=.55 or r.random()<.8 else a; m=blob(r,w,h); o=np.dstack([a.astype(np.float32),m*255])
    if r.random()<.6: e=cv2.dilate(m,np.ones((3,3),np.uint8)); o[...,:3]=o[...,:3]*m[...,None]+30*(1-m[...,None]); o[...,3]=e*255
    return o
def stamp(c,p,cx,cy,a=0):
    h,w=p.shape[:2]; k=int(math.hypot(w,h))+2; q=np.zeros((k,k,4),np.float32); y,x=(k-h)//2,(k-w)//2; q[y:y+h,x:x+w]=p; put(c,q,cx,cy,a)
def put_p(c,p,g,x,y,a): h,w=p.shape[:2]; stamp(c,cv2.resize(p,(max(3,int(w*g)),max(3,int(h*g))),interpolation=cv2.INTER_AREA),x,y,a)
def invent_deck(r):
    W=np.array([r.uniform(205,255),r.uniform(222,255),r.uniform(228,255)],np.float32); rich=r.random()<.7; fs=[r.uniform(.85,1.75) for _ in range(4)]; pals=[art(r,int(r.uniform(60,120)),120) if rich and r.random()<.85 else pip(r,120) for _ in range(4)]; out=[]; uni={(s,n) for s in range(4) for n in RK if r.random()<(.55 if n==1 else .3 if n==3 else .08 if n<10 else .25)} if rich else set(); rot={n:[(0 if r.random()<.5 else r.uniform(-70,70)) for _ in range(9)] for n in RK}; cross=r.random()<.4
    if r.random()<.5: # pals de família: mateixes tintes i formes diferents
        for p in pals: p[...,:3]=hue(p[...,:3].clip(0,255).astype(np.uint8),int(r.integers(0,180)))
    k=int(r.uniform(5,16)) if r.random()<.8 else 0; lw=1+int(r.random()*1.5); gap=r.random()<.5; big=r.uniform(75,118); same=r.random()
    figs=[] # sota, cavall i rei: sovint la mateixa figura als quatre pals amb la roba canviada
    for f in range(3):
        w,h=int(r.uniform(80,124)),int(r.uniform(150,206)); src=DECK[r.integers(4)*12+9+f] if r.random()<.6 else None; one=r.random()<.6; v=[]
        def cut(q): 
            if src is not None: a=q if q is not None else DECK[r.integers(4)*12+9+f]; return a[(CH-h)//2:(CH-h)//2+h,(CW-w)//2:(CW-w)//2+w].astype(np.float32)
            return pcrop(r,w,h)
        base=cut(src); m=np.zeros((h,w),np.float32)
        for _ in range(int(r.integers(3,7))): cv2.ellipse(m,(int(w*r.uniform(.3,.7)),int(h*r.uniform(.15,.85))),(int(w*r.uniform(.2,.45)),int(h*r.uniform(.1,.35))),r.uniform(0,180),0,360,1.,-1,cv2.LINE_AA)
        if src is not None and r.random()<.7: m[:]=1
        for s in range(4):
            b=base if one else cut(None); b=b.copy()
            if one or r.random()<.4: b=hue(b.clip(0,255).astype(np.uint8),int(r.integers(0,180)) if same<.7 else int(r.normal(0,12)),r.uniform(.7,1.2)).astype(np.float32)
            if r.random()<.2: b=b[:,::-1]
            v.append((b,m))
        figs.append((w,h,v))
    ex,ey,es=r.choice([.24,.76]),r.uniform(.14,.3),r.uniform(30,52)
    for s in range(4):
        for n in RK:
            c=np.empty((CH,CW,3),np.float32); c[:]=W; p=pals[s]
            if (s,n) in uni:
                w,h=int(r.uniform(70,126)),int(r.uniform(110,205)); stamp(c,art(r,w,h),.5+r.normal(0,.02),.5)
                if n>9: g=int(es)/120; put_p(c,p,g,ex,ey,0)
            elif n>9:
                w,h,v=figs[n-10]; b,m=v[s]; y,x=(CH-h)//2,(CW-w)//2; c[y:y+h,x:x+w]=c[y:y+h,x:x+w]*(1-m[...,None])+b*m[...,None]; put_p(c,p,int(es)/120,ex,ey,0)
            else:
                q=int({1:big,2:big*.72,3:big*.6}.get(n,44)); 
                for i,(x,y) in enumerate(POS[n]): put_p(c,p,q*(fs[s] if n>3 else min(1.35,fs[s]))/120,x,y,(180 if y>.5 and n>1 else 0)+(rot[n][i] if cross else 0))
            if k:
                cv2.rectangle(c,(k,k),(CW-1-k,CH-1-k),(50,50,50),lw)
                if gap and s:
                    for j in range(s): x=int(CW/2+(j-(s-1)/2)*26); c[k-2:k+3,x-6:x+6]=W; c[-k-3:-k+2,x-6:x+6]=W
            c=np.clip(c,0,255).astype(np.uint8)
            for t in range(2): cv2.putText(c,str(n),(9,28),0,.55,(30,30,30),1,cv2.LINE_AA); c=c[::-1,::-1].copy()
            out.append(c)
    return out
def view(r,c,hard,bg):
    e=hard; ux=r.normal(0,.014+.036*e,2)*[CW,CH]; a=r.normal(0,1.2+3.4*e); s=1+r.normal(0,.014+.05*e); q=np.float32([[0,0],[CW,0],[CW,CH],[0,CH]]); q=q+r.normal(0,.6+3.2*e,(4,2)).astype(np.float32)
    A=cv2.getRotationMatrix2D((CW/2,CH/2),a,s*.96*min(EW/CW,EH/CH)*1.0); A[:,2]+=[EW/2-CW/2+ux[0]*EW/CW,EH/2-CH/2+ux[1]*EH/CH]; Q=np.float32((A[:,:2]@q.T).T+A[:,2]); M=cv2.getPerspectiveTransform(np.float32([[0,0],[CW,0],[CW,CH],[0,CH]]),Q)
    ax=1+(r.normal(0,.05) if e else r.normal(0,.012)); M=np.array([[ax,0,EW/2*(1-ax)],[0,1,0],[0,0,1]])@M
    cc=cv2.GaussianBlur(c,(0,0),1.0)
    im=cv2.warpPerspective(cc,M,(EW,EH),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT,borderValue=tuple(float(v) for v in bg)).astype(np.float32)
    cov=np.zeros((EH,EW),np.float32) # què queda tapat
    if e and r.random()<.3: k=r.normal(0,.035)*EH; yy,xx=np.mgrid[:EH,:EW].astype(np.float32); im=cv2.remap(im,xx,yy+k*((xx/EW-.5)**2*4-.5),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    if e:
        if r.random()<.35: # el polze que aguanta el munt, pel costat
            sd=r.choice([0,1]); y0=r.uniform(.2,.8)*EH; w=int(r.uniform(9,17)); x1=EW*(r.uniform(.45,.85) if sd else r.uniform(.15,.55)); x0=EW+12 if sd else -12; sk=np.array(SK[r.integers(len(SK))],np.float32)*r.uniform(.9,1.1); m=np.zeros((EH,EW),np.float32); cv2.line(m,(int(x0),int(y0+r.normal(0,14))),(int(x1),int(y0)),1.,w,cv2.LINE_AA); im=im*(1-m[...,None])+sk*(1-.2*np.linspace(0,1,EH,dtype=np.float32)[:,None,None])*m[...,None]; cov=np.maximum(cov,m)
        t=r.random()
        if t<.62: # dits o cartes al damunt, de vegades més de mitja carta
            if r.random()<.55:
                sk=np.array(SK[r.integers(len(SK))],np.float32); p0=r.uniform(0,1,2)*[EW,EH]; an=r.uniform(0,6.28); w=int(r.uniform(8,22)); n=np.array([-math.sin(an),math.cos(an)])
                for j in range(int(r.choice([1,1,1,2,3]))):
                    q0=p0+n*j*w*1.05; p1=q0+np.array([math.cos(an),math.sin(an)])*130; m=np.zeros((EH,EW),np.float32); cv2.line(m,tuple(int(v) for v in q0),tuple(int(v) for v in p1),1.,w,cv2.LINE_AA); sh=1-.25*np.abs(np.linspace(-1,1,EW,dtype=np.float32))[None,:,None]
                    im=im*(1-m[...,None])+sk*sh*m[...,None]; cov=np.maximum(cov,m)
            else:
                for _ in range(1 if r.random()<.75 else 2):
                    an=r.uniform(0,6.28); n=np.array([math.cos(an),math.sin(an)]); yy,xx=np.mgrid[:EH,:EW]; d=((xx-EW/2)*n[0]/(EW/2)+(yy-EH/2)*n[1]/(EH/2)); th=np.quantile(d,r.uniform(.38,.95)); o=d>th; f=r.random()
                    c2=cv2.warpAffine(DECK[r.integers(len(DECK))] if f<.8 else pcrop(r,CW,CH).astype(np.uint8),cv2.getRotationMatrix2D((CW/2,CH/2),r.uniform(-40,40),r.uniform(.45,.75)),(CW,CH),borderMode=cv2.BORDER_REFLECT); x0,y0=int(r.integers(0,CW-EW)),int(r.integers(0,CH-EH)); im[o]=c2[y0:y0+EH,x0:x0+EW][o]*r.uniform(.8,1.1); cov[o]=1
        if r.random()<.35: g=np.linspace(r.uniform(.5,1.2),r.uniform(.5,1.2),EH if r.random()<.5 else EW,dtype=np.float32); im*=g[:,None,None] if len(g)==EH else g[None,:,None]
        if r.random()<.25: m=np.zeros((EH,EW),np.float32); cv2.fillPoly(m,[(r.uniform(-.3,1.3,(4,2))*[EW,EH]).astype(int)],1.); im*=(1-cv2.GaussianBlur(m,(0,0),r.uniform(.6,6))*r.uniform(.2,.6))[...,None]
        if r.random()<.2: m=np.zeros((EH,EW),np.float32); cv2.ellipse(m,(int(r.uniform(0,EW)),int(r.uniform(0,EH))),(int(r.uniform(5,22)),int(r.uniform(4,14))),r.uniform(0,180),0,360,1.,-1); im+=(cv2.GaussianBlur(m,(0,0),r.uniform(2,8))*r.uniform(40,200))[...,None]
        t=r.random()
        if t<.25: k=int(r.uniform(2,8)); K=np.zeros((k,k),np.float32); an=r.uniform(0,3.14); cv2.line(K,(int(k/2-k/2*math.cos(an)),int(k/2-k/2*math.sin(an))),(int(k/2+k/2*math.cos(an)),int(k/2+k/2*math.sin(an))),1.); im=cv2.filter2D(im,-1,K/max(1,K.sum()))
        elif t<.55: im=cv2.GaussianBlur(im,(0,0),r.uniform(.3,1.9))
        elif t<.7: k=r.uniform(.28,.6); im=cv2.resize(cv2.resize(im,(int(EW*k),int(EH*k)),interpolation=cv2.INTER_AREA),(EW,EH),interpolation=cv2.INTER_LINEAR)
    else: im=cv2.GaussianBlur(im,(0,0),r.uniform(.2,.7))
    im*=r.uniform(.35,1.25)*(1+r.normal(0,.07+.05*e,3)); 
    if e and r.random()<.5: im=255*(np.clip(im,0,255)/255)**r.uniform(.7,1.4)
    im+=r.normal(0,r.uniform(0,3+7*e),im.shape); return np.clip(im,0,255).astype(np.uint8),1-cv2.resize(cov,(4,6),interpolation=cv2.INTER_AREA)
def batch(seed):
    r=R(seed); u=r.random(); d=POL if u<.4 else DECK if u<.5 else invent_deck(r); T=[];Q=[]; one=r.random()<.5; b0=r.uniform(20,240,3); h=r.uniform(.4,1.3)
    if u<.5 and r.random()<.2: k=int(r.integers(0,180)); d=[hue(c,k) for c in d]
    for c in d: T.append(view(r,c,0,r.uniform(20,240,3))); Q.append(view(r,c,h,b0 if one else r.uniform(20,240,3)))
    return np.stack([t[0] for t in T]),np.stack([q[0] for q in Q]),np.stack([q[1] for q in Q])
if __name__=='__main__':
    import time; o=[]; t=time.time()
    for s in range(4): T,Q,_=batch(s); o.append(np.vstack([np.hstack(T[:24]),np.hstack(Q[:24]),np.hstack(T[24:]),np.hstack(Q[24:])]))
    print((time.time()-t)/4); cv2.imwrite('eg.jpg',np.vstack(o))
