import cv2,numpy as np,glob,random,math
cv2.setNumThreads(1)
S=320
CARDS=[cv2.imread(f,cv2.IMREAD_UNCHANGED) for f in sorted(glob.glob('/tmp/w/cards/card_*.png'))]
def prep(c):
    if c.shape[2]==3: c=cv2.cvtColor(c,cv2.COLOR_BGR2BGRA)
    c=cv2.resize(c,(104,160),interpolation=cv2.INTER_AREA)
    a=c[...,3:]/255.; rgb=(c[...,:3]*a+255*(1-a)).astype(np.uint8)
    return rgb
CARDS=[prep(c) for c in CARDS]
BG=[cv2.imread(f) for f in sorted(glob.glob('/tmp/w/coco128/images/train2017/*.jpg'))]
R=np.random.default_rng
def noise(r,sx,sy,amp):
    n=r.normal(0,1,(max(2,int(sy)),max(2,int(sx)))).astype(np.float32)
    return cv2.resize(n,(S,S),interpolation=cv2.INTER_CUBIC)*amp
def col(r,lo=15,hi=250): return r.uniform(lo,hi,3).astype(np.float32)
def wood(r):
    b=np.array([r.uniform(30,150),r.uniform(60,190),r.uniform(90,225)],np.float32); b=np.sort(b)
    g=noise(r,r.uniform(2,5),r.uniform(40,120),r.uniform(5,20))+noise(r,3,4,10)+noise(r,20,160,r.uniform(2,9))
    im=b+g[...,None]
    if r.random()<.5:
        w=int(r.uniform(30,110))
        for y in range(int(r.uniform(0,w)),S,w): im[y:y+1+int(r.random()*2)]*=r.uniform(.4,.8)
    return im
def cloth(r):
    k=r.random()
    base=col(r) if k<.5 else np.full(3,r.uniform(190,250),np.float32)+r.normal(0,5,3).astype(np.float32)
    im=np.tile(base,(S,S,1)).astype(np.float32)
    t=r.random(); yy,xx=np.mgrid[:S,:S].astype(np.float32); p=r.uniform(8,60); c2=col(r)
    if t<.25: m=((xx//p+yy//p)%2)
    elif t<.45: m=(((xx//p)%2)+((yy//p)%2))/2
    elif t<.6: m=((xx//p)%2)
    elif t<.75: m=((((xx%p)-p/2)**2+((yy%p)-p/2)**2)<(p*r.uniform(.1,.35))**2)
    elif t<.85:
        m=np.zeros((S,S),np.float32)
        for _ in range(int(r.uniform(10,60))):
            cv2.ellipse(m,(int(r.uniform(0,S)),int(r.uniform(0,S))),(int(r.uniform(2,18)),int(r.uniform(2,18))),r.uniform(0,180),0,360,1.,-1 if r.random()<.6 else 1)
    else: m=np.zeros((S,S),np.float32)
    im+= (c2-base)*np.asarray(m,np.float32)[...,None]*r.uniform(.15,1)
    if r.random()<.7: im+=(noise(r,160,160,r.uniform(1,7))+noise(r,5,5,r.uniform(2,12)))[...,None]
    return im
def photo(r):
    b=BG[r.integers(len(BG))]; h,w=b.shape[:2]; s=int(min(h,w)*r.uniform(.4,1)); y=r.integers(0,h-s+1); x=r.integers(0,w-s+1)
    return cv2.resize(b[y:y+s,x:x+s],(S,S)).astype(np.float32)
def back(r):
    im=np.tile(col(r),(160,104,1)).astype(np.float32); c=tuple(float(v) for v in col(r)); p=int(r.uniform(4,18)); t=r.random()
    if t<.6:
        for k in range(-160,264,p):
            cv2.line(im,(k,0),(k+160,160),c,1+int(r.random()*2)); 
            if t<.45: cv2.line(im,(k+160,0),(k,160),c,1+int(r.random()*2))
    elif t<.8:
        for y in range(0,160,p):
            for x in range(0,104,p): cv2.circle(im,(x,y),max(1,p//4),c,-1)
    if r.random()<.75:
        b=int(r.uniform(3,9)); w=np.full_like(im,r.uniform(220,255)); w[b:-b,b:-b]=im[b:-b,b:-b]; im=w
    return np.clip(im,0,255).astype(np.uint8)
def front(r):
    if r.random()<.82: c=CARDS[r.integers(len(CARDS)-0)].copy()
    else: # invented design: frame + pips, so the net does not memorise one deck
        c=np.full((160,104,3),r.uniform(225,255),np.uint8); k=tuple(int(v) for v in col(r,0,200)); m=int(r.uniform(6,14))
        if r.random()<.8: cv2.rectangle(c,(m,m),(103-m,159-m),(40,40,40),1)
        nx,ny=int(r.integers(1,4)),int(r.integers(1,5))
        for i in range(nx):
            for j in range(ny):
                q=(int((i+.5)*104/nx*.8+10),int((j+.5)*160/ny*.8+16)); a=int(r.uniform(6,15))
                if r.random()<.5: cv2.circle(c,q,a,k,-1); cv2.circle(c,q,a,(30,30,30),1)
                else: cv2.ellipse(c,q,(a//2,a+4),r.uniform(0,180),0,360,k,-1)
        cv2.putText(c,str(int(r.integers(1,13))),(4,14),0,.4,(20,20,20),1)
    f=c.astype(np.float32); 
    f=f*(1+r.normal(0,.05,3).astype(np.float32)); 
    f=(f-128)*r.uniform(.8,1.1)+128-r.uniform(0,20); return np.clip(f,0,255).astype(np.uint8)
MASK=np.zeros((160,104),np.uint8); cv2.rectangle(MASK,(7,0),(96,159),255,-1); cv2.rectangle(MASK,(0,7),(103,152),255,-1)
for p in((7,7),(96,7),(7,152),(96,152)): cv2.circle(MASK,p,7,255,-1)
def layout(r):
    L=r.uniform(38,150); t=r.random(); out=[]
    if t<.06: return []
    if t<.36: # row/grid laid by hand
        n=int(r.integers(1,25)); L=min(L,250/math.sqrt(n)*1.05); gx=r.uniform(.3,1.25)*L*.65; gy=r.uniform(.85,1.2)*L; cols=max(1,min(n,int(r.uniform(.6,1.1)*S/gx))); a0=r.normal(0,8)+ (90 if r.random()<.2 else 0)
        rows=(n+cols-1)//cols; ox=S/2-(cols-1)*gx/2+r.normal(0,15); oy=S/2-(rows-1)*gy/2+r.normal(0,15); rot=math.radians(r.normal(0,12)+(90 if r.random()<.3 else 0))
        for i in range(n):
            x=ox+(i%cols)*gx-S/2+r.normal(0,2.5); y=oy+(i//cols)*gy-S/2+r.normal(0,2.5)
            out.append((S/2+x*math.cos(rot)-y*math.sin(rot),S/2+x*math.sin(rot)+y*math.cos(rot),a0+math.degrees(rot)+r.normal(0,5),L))
    elif t<.62: # scattered
        n=int(r.integers(1,22)); L=min(L,300/math.sqrt(n))
        pts=[]
        for _ in range(n*6):
            if len(pts)>=n:break
            q=(r.uniform(20,S-20),r.uniform(20,S-20))
            if all(math.hypot(q[0]-a,q[1]-b)>L*.5 for a,b in pts): pts.append(q)
        out=[(x,y,r.uniform(0,360),L) for x,y in pts]
    elif t<.86: # fans / overlapped lines, 1..3
        for _ in range(int(r.integers(1,4))):
            n=int(r.integers(2,10)); l=L*r.uniform(.9,1.05); da=r.uniform(4,17); rad=l*r.uniform(.6,1.6); cx,cy=r.uniform(50,S-50,2); a0=r.uniform(0,360); s=r.choice([-1,1]); line=r.random()<.35; st=l*r.uniform(.17,.6)
            for i in range(n):
                if line: a=a0; th=math.radians(a0); d=(i-n/2)*st; out.append((cx+d*math.cos(th),cy+d*math.sin(th),a+r.normal(0,3),l))
                else: a=a0+s*(i-n/2)*da; th=math.radians(a-90); out.append((cx+(rad)*math.cos(th)-rad*math.cos(math.radians(a0-90)),cy+rad*math.sin(th)-rad*math.sin(math.radians(a0-90)),a,l))
    else:
        n=int(r.integers(1,5)); L=r.uniform(90,220); out=[(r.uniform(60,S-60),r.uniform(60,S-60),r.uniform(0,360),L) for _ in range(n)]
    return out
def shape(r,im):
    q=r.random(); x,y=r.uniform(0,S,2); a=r.uniform(8,60); c=tuple(float(v) for v in (col(r) if r.random()<.6 else np.array([120,150,210])*r.uniform(.5,1.15)))
    if q<.4: cv2.ellipse(im,(int(x),int(y)),(int(a),int(a*r.uniform(.3,1))),r.uniform(0,360),0,360,c,-1,cv2.LINE_AA)
    elif q<.7: cv2.fillPoly(im,[cv2.boxPoints(((x,y),(a*r.uniform(.5,3),a*r.uniform(.2,1.2)),r.uniform(0,90))).astype(int)],c,cv2.LINE_AA)
    elif q<.9:
        for _ in range(int(r.integers(1,5))): # fingers
            t=r.uniform(-.4,.4); cv2.line(im,(int(x),int(y)),(int(x+a*2*math.cos(t+a)),int(y+a*2*math.sin(t+a))),c,int(r.uniform(6,18)),cv2.LINE_AA); x+=r.uniform(6,16)
    else: cv2.circle(im,(int(x),int(y)),int(a),c,int(r.uniform(1,6)),cv2.LINE_AA)
def sample(seed):
    r=R(seed); t=r.random(); im=wood(r) if t<.38 else cloth(r) if t<.75 else photo(r)
    im=np.clip(im,0,255).astype(np.float32).copy()
    if t<.75 and r.random()<.5:
        M=cv2.getRotationMatrix2D((S/2,S/2),r.uniform(0,360),1.45); im=cv2.warpAffine(im,M,(S,S),borderMode=cv2.BORDER_REFLECT)
    im=im.copy()
    for _ in range(int(r.integers(0,4))): shape(r,im)
    items=layout(r); sc=r.uniform(.0,.35); 
    H=cv2.getPerspectiveTransform(np.float32([[0,0],[S,0],[S,S],[0,S]]),np.float32([[S*sc*r.random(),S*sc*.6*r.random()],[S-S*sc*r.random(),S*sc*.6*r.random()],[S,S],[0,S]])) if r.random()<.6 else np.eye(3)
    if r.random()<.35 and items:
        rr=cv2.getRotationMatrix2D((S/2,S/2),r.uniform(0,360),1); H=np.vstack([rr,[0,0,1]])@H
    own=np.zeros((S,S),np.int32); same=r.random(); bk=back(r); areas=[]
    for i,(x,y,a,L) in enumerate(items,1):
        s=L/160.; asp=r.uniform(.97,1.06) if i==1 else asp
        c=back(r) if same<.02 else bk if same<.16 or r.random()<.02 else front(r)
        A=np.vstack([cv2.getRotationMatrix2D((52,80),-a,s),[0,0,1]]); A[0,2]+=x-52; A[1,2]+=y-80
        M=H@A@np.diag([asp,1,1])
        w=cv2.warpPerspective(c,M,(S,S),flags=cv2.INTER_AREA if s<.5 else cv2.INTER_LINEAR); m=cv2.warpPerspective(MASK,M,(S,S),flags=cv2.INTER_LINEAR).astype(np.float32)/255
        if m.max()<.5: areas.append(0); continue
        o=r.uniform(.5,3); sh=cv2.GaussianBlur(cv2.warpAffine(m,np.float32([[1,0,o],[0,1,o]]),(S,S)),(0,0),r.uniform(.6,2.5)); im*=(1-sh*r.uniform(.1,.5))[...,None]
        im=im*(1-m[...,None])+w.astype(np.float32)*m[...,None]
        own[m>.5]=i; 
        full=np.abs(cv2.contourArea(cv2.perspectiveTransform(np.float32([[[0,0],[104,0],[104,160],[0,160]]]),M)[0])); areas.append(full)
    im=im.copy()
    if items and r.random()<.3:
        b=im.copy(); shape(r,b); d=np.abs(b-im).sum(2)>0; im=b; own[d]=0
    # light
    g=1+noise(r,2.5,2.5,r.uniform(0,.14)); im=im*g[...,None]*r.uniform(.45,1.2)*(1+r.normal(0,.07,3).astype(np.float32))
    if r.random()<.25:
        q=np.zeros((S,S),np.float32); cv2.fillPoly(q,[(r.uniform(-50,S+50,(4,2))).astype(int)],1.); im*=(1-cv2.GaussianBlur(q,(0,0),r.uniform(1,12))*r.uniform(.2,.55))[...,None]
    if r.random()<.15: q=np.zeros((S,S),np.float32); cv2.circle(q,tuple(int(v) for v in r.uniform(0,S,2)),int(r.uniform(10,50)),1.,-1); im+=(cv2.GaussianBlur(q,(0,0),12)*r.uniform(40,150))[...,None]
    if r.random()<.5: im=cv2.GaussianBlur(im,(0,0),r.uniform(.4,1.5))
    im+=r.normal(0,r.uniform(0,9),im.shape).astype(np.float32); im=np.clip(im,0,255).astype(np.uint8)
    if r.random()<.5: im=cv2.imdecode(cv2.imencode('.jpg',im,[1,int(r.uniform(35,90))])[1],1)
    pts=[]
    for i,f in enumerate(areas,1):
        if f<=0: continue
        ys,xs=np.nonzero(own==i)
        if len(xs)>=max(20,.14*f):
            d=cv2.distanceTransform((own==i).astype(np.uint8),cv2.DIST_L2,3); cx,cy=xs.mean(),ys.mean()
            if own[int(cy),int(cx)]!=i: j=np.argmax(d); cy,cx=divmod(j,S)
            pts.append((float(cx),float(cy)))
    return im,pts
if __name__=='__main__':
    import time; t=time.time(); o=[]
    for s in range(20):
        im,p=sample(1000+s); 
        for x,y in p: cv2.circle(im,(int(x),int(y)),4,(255,0,255),-1)
        cv2.putText(im,str(len(p)),(5,25),0,.9,(0,255,0),2); o.append(im)
    print((time.time()-t)/20); cv2.imwrite('syn.jpg',np.vstack([np.hstack(o[k:k+5]) for k in range(0,20,5)]))
