# Com gen.py, però cada carta porta la seva classe: 0 sense valor, 1 as, 2 tres, 3 sota, 4 cavall, 5 rei.
import cv2,numpy as np,glob,random,math,re,os
import gen
from gen import R,col,shape,back,noise
S=384; gen.S=S; cv2.setNumThreads(1)
CL={1:1,3:2,10:3,11:4,12:5}
DECK={k:[] for k in range(6)}
for f in sorted(glob.glob('/tmp/w/cards/card_*_*.png')):
    r=int(re.search(r'_(\d+)\.png',f).group(1))
    if r in(8,9): continue
    c=cv2.imread(f,cv2.IMREAD_UNCHANGED); a=c[...,3:]/255. if c.shape[2]==4 else 1; DECK[CL.get(r,0)].append(cv2.resize((c[...,:3]*a+255*(1-a)).astype(np.uint8),(156,240),interpolation=cv2.INTER_AREA))
EM=[cv2.imread(f'/tmp/w/em/{k}.png',cv2.IMREAD_UNCHANGED) for k in('oros','copa','espasa','basto')]
POS={1:[(.5,.5)],2:[(.5,.27),(.5,.73)],3:[(.5,.2),(.5,.5),(.5,.8)],4:[(.28,.25),(.72,.25),(.28,.75),(.72,.75)],5:[(.28,.23),(.72,.23),(.5,.5),(.28,.77),(.72,.77)],6:[(.28,.2),(.72,.2),(.28,.5),(.72,.5),(.28,.8),(.72,.8)],7:[(.28,.2),(.72,.2),(.5,.35),(.28,.5),(.72,.5),(.28,.8),(.72,.8)]}
def drawn(r): # baralla inventada, perquè no aprengui un sol dibuix
    n=int(r.choice([1,1,3,3,3,2,4,5,6,7])); c=np.full((240,156,3),r.uniform(228,255),np.float32); e=EM[r.integers(4)]; sz=int({1:r.uniform(80,118),2:70,3:r.uniform(50,68)}.get(n,r.uniform(38,50)))
    p=cv2.resize(e,(sz,sz),interpolation=cv2.INTER_AREA).astype(np.float32); a0=r.uniform(-50,50) if r.random()<.5 else 0
    for x,y in POS[n]:
        a=a0+(180 if y>.5 and r.random()<.6 else 0); q=cv2.warpAffine(p,cv2.getRotationMatrix2D((sz/2,sz/2),a,1),(sz,sz)); X,Y=int(x*156-sz/2),int(y*240-sz/2); x0,y0=max(0,X),max(0,Y); x1,y1=min(156,X+sz),min(240,Y+sz); s=q[y0-Y:y1-Y,x0-X:x1-X]; m=s[...,3:]/255; c[y0:y1,x0:x1]=c[y0:y1,x0:x1]*(1-m)+s[...,:3]*m
    if r.random()<.8: cv2.rectangle(c,(14,14),(141,225),(50,50,50),1)
    c=np.clip(c,0,255).astype(np.uint8)
    for t in range(2):
        cv2.putText(c,str(n),(5,22),int(r.integers(0,5)),.6,(30,30,30),1,cv2.LINE_AA); c=c[::-1,::-1].copy()
    return c.astype(np.uint8),CL.get(n,0)
def front(r):
    if r.random()<.22: c,k=drawn(r)
    else: k=int(r.choice(6,p=[.25,.15,.18,.14,.14,.14])); c=DECK[k][r.integers(len(DECK[k]))].copy()
    if r.random()<.25: c=c[:,::-1].copy() # figures que miren cap a l'altra banda
    h=cv2.cvtColor(c,cv2.COLOR_BGR2HSV).astype(np.float32); h[...,0]=(h[...,0]+r.normal(0,5))%180; h[...,1]=np.clip(h[...,1]*r.uniform(.6,1.25),0,255); c=cv2.cvtColor(h.astype(np.uint8),cv2.COLOR_HSV2BGR)
    if r.random()<.3: # tapa els números
        for (x,y) in((0,0),(130,214)): cv2.rectangle(c,(x,y),(x+26,y+26),(245,248,250),-1)
    if r.random()<.6: # deforma una mica el dibuix
        yy,xx=np.mgrid[:240,:156].astype(np.float32); f=lambda: cv2.resize(r.normal(0,1,(5,4)).astype(np.float32),(156,240),interpolation=cv2.INTER_CUBIC)*r.uniform(1,5); c=cv2.remap(c,xx+f(),yy+f(),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    f=c.astype(np.float32)*(1+r.normal(0,.04,3).astype(np.float32)); f=(f-128)*r.uniform(.75,1.1)+128-r.uniform(0,20); return np.clip(f,0,255).astype(np.uint8),k
MASK=np.zeros((240,156),np.uint8); cv2.rectangle(MASK,(10,0),(145,239),255,-1); cv2.rectangle(MASK,(0,10),(155,229),255,-1)
for p in((10,10),(145,10),(10,229),(145,229)): cv2.circle(MASK,p,10,255,-1)
def layout(r):
    t=r.random(); L=r.uniform(75,190); out=[]
    if t<.05: return []
    if t<.45:
        n=int(r.integers(1,16)); L=min(L,340/math.sqrt(n)*.98); gx=r.uniform(.62,1.1)*L*.68; gy=r.uniform(.9,1.15)*L; cols=max(1,min(n,int(r.uniform(.65,1.1)*S/gx))); rows=(n+cols-1)//cols; rot=math.radians(r.normal(0,10)+(90 if r.random()<.25 else 0)); ox=-(cols-1)*gx/2+r.normal(0,12); oy=-(rows-1)*gy/2+r.normal(0,12)
        for i in range(n):
            x=ox+(i%cols)*gx+r.normal(0,3); y=oy+(i//cols)*gy+r.normal(0,3); out.append((S/2+x*math.cos(rot)-y*math.sin(rot),S/2+x*math.sin(rot)+y*math.cos(rot),math.degrees(rot)+r.normal(0,7)+(180 if r.random()<.35 else 0),L))
    elif t<.75:
        n=int(r.integers(1,13)); L=min(L,360/math.sqrt(n)); P=[]
        for _ in range(n*8):
            if len(P)>=n: break
            q=(r.uniform(25,S-25),r.uniform(25,S-25))
            if all(math.hypot(q[0]-a,q[1]-b)>L*.62 for a,b in P): P.append(q)
        out=[(x,y,r.uniform(0,360),L) for x,y in P]
    else:
        for _ in range(int(r.integers(1,3))):
            n=int(r.integers(2,7)); l=L*r.uniform(.85,1.1); da=r.uniform(9,24); rad=l*r.uniform(.7,1.4); cx,cy=r.uniform(90,S-90,2); a0=r.uniform(-60,60) if r.random()<.6 else r.uniform(0,360)
            for i in range(n): a=a0+(i-n/2)*da; th=math.radians(a-90); b=math.radians(a0-90); out.append((cx+rad*(math.cos(th)-math.cos(b)),cy+rad*(math.sin(th)-math.sin(b)),a,l))
    return out
def sample(seed):
    r=R(seed); t=r.random(); im=gen.wood(r) if t<.36 else gen.cloth(r) if t<.72 else gen.photo(r); im=np.clip(im,0,255).astype(np.float32).copy()
    if t<.72 and r.random()<.5: im=cv2.warpAffine(im,cv2.getRotationMatrix2D((S/2,S/2),r.uniform(0,360),1.45),(S,S),borderMode=cv2.BORDER_REFLECT)
    im=im.copy()
    for _ in range(int(r.integers(0,4))): shape(r,im)
    items=layout(r); sc=r.uniform(0,.3); H=cv2.getPerspectiveTransform(np.float32([[0,0],[S,0],[S,S],[0,S]]),np.float32([[S*sc*r.random(),S*sc*.6*r.random()],[S-S*sc*r.random(),S*sc*.6*r.random()],[S,S],[0,S]])) if r.random()<.6 else np.eye(3)
    own=np.zeros((S,S),np.int32); info=[]; asp=r.uniform(.96,1.06)
    for i,(x,y,a,L) in enumerate(items,1):
        s=L/240.; c,k=(cv2.resize(back(r),(156,240)),0) if r.random()<.02 else front(r); A=np.vstack([cv2.getRotationMatrix2D((78,120),-a,s),[0,0,1]]); A[0,2]+=x-78; A[1,2]+=y-120; M=H@A@np.diag([asp,1,1])
        if s<.45: c2=cv2.GaussianBlur(c,(0,0),.35/s)
        else: c2=c
        w=cv2.warpPerspective(c2,M,(S,S),flags=cv2.INTER_LINEAR); m=cv2.warpPerspective(MASK,M,(S,S),flags=cv2.INTER_LINEAR).astype(np.float32)/255
        if m.max()<.5: info.append((0,k)); continue
        o=r.uniform(.5,3); sh=cv2.GaussianBlur(cv2.warpAffine(m,np.float32([[1,0,o],[0,1,o]]),(S,S)),(0,0),r.uniform(.6,3)); im*=(1-sh*r.uniform(.1,.5))[...,None]; im=im*(1-m[...,None])+w.astype(np.float32)*m[...,None]; own[m>.5]=i
        info.append((abs(cv2.contourArea(cv2.perspectiveTransform(np.float32([[[0,0],[156,0],[156,240],[0,240]]]),M)[0])),k))
    im=im.copy()
    if items and r.random()<.3: b=im.copy(); shape(r,b); d=np.abs(b-im).sum(2)>0; im=b; own[d]=0
    im=im*(1+noise(r,2.5,2.5,r.uniform(0,.14)))[...,None]*r.uniform(.45,1.2)*(1+r.normal(0,.07,3).astype(np.float32))
    if r.random()<.25: q=np.zeros((S,S),np.float32); cv2.fillPoly(q,[(r.uniform(-50,S+50,(4,2))).astype(int)],1.); im*=(1-cv2.GaussianBlur(q,(0,0),r.uniform(1,12))*r.uniform(.2,.55))[...,None]
    if r.random()<.45: im=cv2.GaussianBlur(im,(0,0),r.uniform(.4,1.3))
    im+=r.normal(0,r.uniform(0,8),im.shape).astype(np.float32); im=np.clip(im,0,255).astype(np.uint8)
    if r.random()<.4: im=cv2.imdecode(cv2.imencode('.jpg',im,[1,int(r.uniform(45,92))])[1],1)
    pts=[]
    for i,(f,k) in enumerate(info,1):
        if f<=0: continue
        ys,xs=np.nonzero(own==i)
        if len(xs)>=max(60,.22*f):
            cx,cy=xs.mean(),ys.mean()
            if own[int(cy),int(cx)]!=i: d=cv2.distanceTransform((own==i).astype(np.uint8),cv2.DIST_L2,3); cy,cx=divmod(int(np.argmax(d)),S)
            pts.append((float(cx),float(cy),k,len(xs)/f))
    return im,pts
if __name__=='__main__':
    import time; t=time.time(); o=[]
    for s in range(15):
        im,p=sample(3000+s)
        for x,y,k,_ in p: cv2.putText(im,'.A3SCR'[k],(int(x)-8,int(y)+8),0,.9,(255,0,255),3)
        o.append(im)
    print((time.time()-t)/15); cv2.imwrite('syn2.jpg',np.vstack([np.hstack(o[k:k+5]) for k in range(0,15,5)]))
