# Escenes per al detector: cartes a taula, a la mà, en ventall i mig tapades pels dits.
# De cada carta en surt el centre visible i la geometria sencera (centre, llargada, amplada i angle), encara que no es vegi tota.
import cv2,numpy as np,glob,math,re
import gen
from gen import R,col,shape,noise
S=384; gen.S=S; cv2.setNumThreads(1)
CW,CH=156,240
def rd(f):
    c=cv2.imread(f,cv2.IMREAD_UNCHANGED); a=c[...,3:]/255. if c.shape[2]==4 else 1
    return cv2.resize((c[...,:3]*a+255*(1-a)).astype(np.uint8),(CW,CH),interpolation=cv2.INTER_AREA)
DECK=[rd(f) for f in sorted(glob.glob('/tmp/w/cards/card_*_*.png'))]
EM=[cv2.imread(f,cv2.IMREAD_UNCHANGED) for f in sorted(glob.glob('/tmp/w/em/*.png'))]
PH=gen.BG
POL=list(np.load('/tmp/pol/pol.npy')); gen.BG+= [cv2.imread('/tmp/pol/bg%02d.jpg'%k) for k in (3,20,40,60,80)]*2
POS={1:[(.5,.5)],2:[(.5,.27),(.5,.73)],3:[(.5,.2),(.5,.5),(.5,.8)],4:[(.28,.25),(.72,.25),(.28,.75),(.72,.75)],5:[(.28,.23),(.72,.23),(.5,.5),(.28,.77),(.72,.77)],6:[(.28,.2),(.72,.2),(.28,.5),(.72,.5),(.28,.8),(.72,.8)],7:[(.28,.2),(.72,.2),(.5,.35),(.28,.5),(.72,.5),(.28,.8),(.72,.8)],8:[(.28,.15),(.72,.15),(.28,.38),(.72,.38),(.28,.62),(.72,.62),(.28,.85),(.72,.85)],9:[(.22,.18),(.5,.18),(.78,.18),(.22,.5),(.5,.5),(.78,.5),(.22,.82),(.5,.82),(.78,.82)]}
def pcrop(r,w,h):
    b=PH[r.integers(len(PH))]; H,W=b.shape[:2]; k=r.uniform(.25,.9); ch=int(min(H,W*h/w)*k); cw=max(4,int(ch*w/h)); y=r.integers(0,H-ch+1); x=r.integers(0,W-cw+1); return cv2.resize(b[y:y+ch,x:x+cw],(w,h),interpolation=cv2.INTER_AREA).astype(np.float32)
def pip(r,sz): # un pal inventat
    t=r.random()
    if t<.4: p=cv2.resize(EM[r.integers(len(EM))],(sz,sz),interpolation=cv2.INTER_AREA).astype(np.float32)
    else:
        p=np.zeros((sz,sz,4),np.float32); m=np.zeros((sz,sz),np.uint8); c=sz/2; n=int(r.integers(3,11)); rad=sz*.47*np.where(np.arange(2*n)%2,r.uniform(.35,1),1)
        an=np.arange(2*n)*math.pi/n+r.uniform(0,3); el=r.uniform(.35,1); cv2.fillPoly(m,[np.stack([c+rad*np.cos(an)*el,c+rad*np.sin(an)],1).astype(int)],255,cv2.LINE_AA)
        p[...,:3]=col(r,0,235); 
        if r.random()<.5: q=np.zeros_like(m); cv2.circle(q,(int(c),int(c)),max(2,int(sz*r.uniform(.1,.25))),255,-1,cv2.LINE_AA); p[...,:3]+=(col(r,0,255)-p[0,0,:3])*(q[...,None]/255.)
        p[...,3]=m
    if r.random()<.5: h=cv2.cvtColor(p[...,:3].clip(0,255).astype(np.uint8),cv2.COLOR_BGR2HSV); h[...,0]=(h[...,0].astype(int)+int(r.integers(0,180)))%180; p[...,:3]=cv2.cvtColor(h,cv2.COLOR_HSV2BGR)
    return p
def put(c,p,x,y,a,):
    sz=p.shape[0]; q=cv2.warpAffine(p,cv2.getRotationMatrix2D((sz/2,sz/2),a,1),(sz,sz)); X,Y=int(x*CW-sz/2),int(y*CH-sz/2); x0,y0=max(0,X),max(0,Y); x1,y1=min(CW,X+sz),min(CH,Y+sz); s=q[y0-Y:y1-Y,x0-X:x1-X]; m=s[...,3:]/255; c[y0:y1,x0:x1]=c[y0:y1,x0:x1]*(1-m)+s[...,:3]*m
def invented(r,p=None,n=None):
    n=n or int(r.integers(1,13)); c=np.full((CH,CW,3),0,np.float32)+np.array([r.uniform(215,255),r.uniform(225,255),r.uniform(230,255)],np.float32)
    if n>9: # figura: un retall qualsevol amb silueta
        w,h=int(r.uniform(80,120)),int(r.uniform(150,200)); f=pcrop(r,w,h) if r.random()<.6 else DECK[r.integers(len(DECK))][(CH-h)//2:(CH-h)//2+h,(CW-w)//2:(CW-w)//2+w].astype(np.float32); m=np.zeros((h,w),np.float32)
        for _ in range(int(r.integers(2,6))): cv2.ellipse(m,(int(w*r.uniform(.3,.7)),int(h*r.uniform(.15,.85))),(int(w*r.uniform(.2,.45)),int(h*r.uniform(.1,.35))),r.uniform(0,180),0,360,1.,-1,cv2.LINE_AA)
        y,x=(CH-h)//2,(CW-w)//2; c[y:y+h,x:x+w]=c[y:y+h,x:x+w]*(1-m[...,None])+f*m[...,None]; q=pip(r,int(r.uniform(34,50))) if p is None else cv2.resize(p,(44,44)); put(c,q,r.choice([.25,.75]),.2,0)
    else:
        sz={1:int(r.uniform(80,125)),2:int(r.uniform(60,85)),3:int(r.uniform(50,70))}.get(n,int(r.uniform(38,52))); q=pip(r,sz) if p is None else cv2.resize(p,(sz,sz)); a0=r.uniform(-50,50) if r.random()<.4 else 0
        for x,y in POS[n]: put(c,q,x,y,a0+(180 if y>.5 and n>1 else 0))
    if r.random()<.75: k=int(r.uniform(5,17)); cv2.rectangle(c,(k,k),(CW-1-k,CH-1-k),(50,50,50),1+int(r.random()*1.4))
    c=np.clip(c,0,255).astype(np.uint8); s=str(n)
    for t in range(2): cv2.putText(c,s,(int(r.uniform(4,20)),int(r.uniform(18,34))),0,r.uniform(.4,.7),(30,30,30),1,cv2.LINE_AA); c=c[::-1,::-1].copy()
    return c
def tint(r,c): # el cartró: blanc, crema o gastat
    f=c.astype(np.float32)*(np.array([r.uniform(.78,1),r.uniform(.9,1),1],np.float32) if r.random()<.5 else 1)*(1+r.normal(0,.04,3).astype(np.float32)); return np.clip((f-128)*r.uniform(.75,1.1)+128-r.uniform(0,20),0,255).astype(np.uint8)
def bk(r):
    b=cv2.resize(gen.back(r),(CW,CH)); return b
def face(r):
    t=r.random(); return tint(r,POL[r.integers(48)] if t<.42 else DECK[r.integers(len(DECK))] if t<.6 else invented(r))
def cmask(r):
    k=int(r.uniform(6,14)); M=np.zeros((CH,CW),np.uint8); cv2.rectangle(M,(k,0),(CW-1-k,CH-1),255,-1); cv2.rectangle(M,(0,k),(CW-1,CH-1-k),255,-1)
    for p in((k,k),(CW-1-k,k),(k,CH-1-k),(CW-1-k,CH-1-k)): cv2.circle(M,p,k,255,-1)
    return M
SK=[(150,180,225),(120,155,210),(105,140,200),(85,115,175),(60,85,135),(45,65,105),(165,190,235)]
def finger(r,im,own,p0,p1,w,sk,behind=None): # dit: càpsula amb volum, ungla i ombra. behind: màscara on no es pinta
    m=np.zeros((S,S),np.float32); a=np.array(p0,float); b=np.array(p1,float); mid=(a+b)/2+r.normal(0,w*.25,2); pts=[a,mid,b]
    for q0,q1,ww in((pts[0],pts[1],w),(pts[1],pts[2],w*.92)): cv2.line(m,tuple(int(v*8) for v in q0),tuple(int(v*8) for v in q1),1.,max(2,int(ww)),cv2.LINE_AA,3)
    if behind is not None: m*=1-behind
    if m.max()<=0: return im
    sh=cv2.GaussianBlur(m,(0,0),w*.22); d=b-a; n=np.array([-d[1],d[0]])/(np.hypot(*d)+1e-6); yy,xx=np.mgrid[:S,:S].astype(np.float32); u=((xx-a[0])*n[0]+(yy-a[1])*n[1])/(w/2); c=np.array(sk,np.float32)*r.uniform(.9,1.08); L=1.04-.28*np.clip(np.abs(u-.2),0,1.2)**2
    im=im*(1-np.clip(cv2.GaussianBlur(m,(0,0),3)-m,0,1)*.45)[...,None]; im=im*(1-m[...,None])+(c*L[...,None]*(1+noise(r,30,30,.03)[...,None]))*m[...,None]
    if behind is None and r.random()<.6:
        e=b-d/(np.hypot(*d)+1e-6)*w*.1; k=np.zeros((S,S),np.float32); cv2.ellipse(k,(int(e[0]),int(e[1])),(max(1,int(w*.3)),max(1,int(w*.22))),math.degrees(math.atan2(d[1],d[0])),0,360,1.,-1,cv2.LINE_AA); im=im*(1-k[...,None]*.5)+np.array([190,195,235],np.float32)*k[...,None]*.5
    if own is not None and behind is None: own[m>.5]=0
    return im
def thing(r,im,H): # objectes que no són cartes: capses, pantalles, llibres, estoigs, dors
    L=r.uniform(40,230); w,h=int(L*r.uniform(.4,.95)),int(L); x,y=r.uniform(0,S,2); t=r.random()
    if t<.35: c=pcrop(r,w,h)
    elif t<.5: c=np.full((h,w,3),0,np.float32)+col(r,0,255); 
    elif t<.7: c=np.full((h,w,3),0,np.float32)+col(r,5,60); k=max(1,int(L*.05)); c[k:-k,k:-k]=pcrop(r,w-2*k,h-2*k)*r.uniform(.5,1.3) # pantalla
    elif t<.85: c=cv2.resize(gen.back(r),(w,h)).astype(np.float32)
    else:
        c=np.full((h,w,3),0,np.float32)+col(r,180,255) # paper escrit
        for yy in range(int(h*.12),int(h*.9),max(4,int(h*r.uniform(.05,.1)))): cv2.line(c,(int(w*.1),yy),(int(w*r.uniform(.5,.92)),yy),(60,60,60),max(1,int(h*.012)))
    m=np.zeros((h,w),np.float32); k=int(min(w,h)*r.choice([0,.05,.12,.35,.5])); cv2.rectangle(m,(k,0),(w-1-k,h-1),1.,-1); cv2.rectangle(m,(0,k),(w-1,h-1-k),1.,-1)
    for p in((k,k),(w-1-k,k),(k,h-1-k),(w-1-k,h-1-k)): cv2.circle(m,p,k,1.,-1)
    A=np.vstack([cv2.getRotationMatrix2D((w/2,h/2),r.uniform(0,360),1),[0,0,1]]); A[0,2]+=x-w/2; A[1,2]+=y-h/2; M=H@A; mm=cv2.warpPerspective(m,M,(S,S)); q=cv2.warpPerspective(c,M,(S,S)); sh=cv2.GaussianBlur(mm,(0,0),r.uniform(1,5)); im*=(1-sh*r.uniform(0,.5))[...,None]; im[:]=im*(1-mm[...,None])+q*mm[...,None]
def bend(r,c,m): # carta corbada pels dits
    k=r.normal(0,.045)*CH; yy,xx=np.mgrid[:CH,:CW].astype(np.float32); d=k*((xx/CW-.5)**2*4-.5); my=yy+d; return cv2.remap(c,xx,my,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE),cv2.remap(m,xx,my,cv2.INTER_LINEAR)
def sample(seed,deck=None,faces=None,mode=None,mv=(0,0,0,1)):
    r=R(seed); m0=r.random(); mt=(mode is None and not faces and r.random()<.5) or mode==2; mode=m0 if mode is None else mode; mode=.99 if mt else mode; nf=faces and len(faces); hand=.42<mode<.86; t=r.random(); im=gen.photo(r) if t<(.6 if hand else .3) else gen.wood(r) if t<.75 else gen.cloth(r); im=np.clip(im,0,255).astype(np.float32).copy()
    if hand and r.random()<.7: im=cv2.GaussianBlur(im,(0,0),r.uniform(.8,5))
    im=im.copy()
    for _ in range(int(r.integers(0,4))): shape(r,im)
    sc=r.uniform(0,.28); H=np.eye(3)
    if r.random()<.6: H=cv2.getPerspectiveTransform(np.float32([[0,0],[S,0],[S,S],[0,S]]),np.float32([[S*sc*r.random(),S*sc*.6*r.random()],[S-S*sc*r.random(),S*sc*.6*r.random()],[S,S],[0,S]]))
    if r.random()<.5: H=np.vstack([cv2.getRotationMatrix2D((S/2,S/2),r.uniform(0,360) if not hand else r.normal(0,25),1),[0,0,1]])@H
    for _ in range(int(r.integers(1,5)) if r.random()<.4 else 0): thing(r,im,H)
    it=[]; sk=SK[r.integers(len(SK))]; info=None
    if mt: # passar un munt: les vistes en una mà, les que falten a l'altra, i una que va d'un costat a l'altre
        L=r.uniform(115,330) if r.random()<.85 else r.uniform(300,460); two=r.random()<.8; a0=r.normal(0,16) if r.random()<.85 else r.uniform(0,360); gap=L*r.uniform(.05,.85); cx,cy=S/2+r.normal(0,45),S/2+r.normal(0,45); mans=[]
        def munt(x,y,a,n,j): return [(x+r.normal(0,L*j),y+r.normal(0,L*j),a+r.normal(0,60*j)+(180 if r.random()<.3 else 0),L*r.uniform(.985,1.015)) for _ in range(n)]
        def peu(x,y,a,n): # el gruix del munt: les de sota surten totes una mica cap al mateix costat
            t=r.uniform(0,6.28); st=L*r.uniform(.004,.03); return [(x+(n-i)*st*math.cos(t)+r.normal(0,1.2),y+(n-i)*st*math.sin(t)+r.normal(0,1.2),a+r.normal(0,1.5),L) for i in range(n)]
        A=[];B=[]; aa=a0+r.normal(0,9); ab=a0+r.normal(0,9); xa,ya=(cx-gap*.6,cy+r.normal(0,L*.1)); xb,yb=(cx+gap*.6,cy+r.normal(0,L*.16)); 
        if two: A=munt(xa,ya,aa,int(r.integers(1,8)),r.uniform(.01,.09)); mans.append((xa,ya,-1))
        B=(peu if r.random()<.6 else lambda x,y,a,n: munt(x,y,a,n,r.uniform(.01,.06)))(xb,yb,ab,int(r.integers(1,9)))
        if r.random()<.6: B.append((xb+r.normal(0,L*.03)-L*r.uniform(0,.35),yb+r.normal(0,L*.05),ab+r.normal(0,5),L)) # la que ja llisca
        mans.append((xb,yb,1)); it=A+B if r.random()<.5 else B+A; 
        for x,y,sd in mans: # palmells al darrere
            if r.random()<.85: w=L*r.uniform(.5,.85); X=x+sd*L*r.uniform(.25,.5); Y=y+L*r.uniform(-.2,.35); im=finger(r,im,None,(X+sd*L*r.uniform(.6,1.1),Y+L*r.uniform(-.5,.9)),(X,Y),w,sk)
    elif mode<.05: pass
    elif mode<.28: # a taula, separades
        n=nf or int(r.integers(1,15)); L=min(r.uniform(70,210),350/math.sqrt(n)*.98); gx=r.uniform(.68,1.1)*L*.68; gy=r.uniform(.95,1.15)*L; k=max(1,min(n,int(r.uniform(.65,1.1)*S/gx))); rows=(n+k-1)//k; ox=S/2-(k-1)*gx/2+r.normal(0,12); oy=S/2-(rows-1)*gy/2+r.normal(0,12)
        it=[(ox+(i%k)*gx+r.normal(0,3),oy+(i//k)*gy+r.normal(0,3),r.normal(0,7)+(180 if r.random()<.35 else 0),L) for i in range(n)]
    elif mode<.42: # escampades, una mica encavalcades
        n=nf or int(r.integers(1,14)); L=min(r.uniform(75,230),380/math.sqrt(n)); P=[]
        for _ in range(n*8):
            if len(P)>=n: break
            q=(r.uniform(15,S-15),r.uniform(15,S-15))
            if all(math.hypot(q[0]-a,q[1]-b)>L*.5 for a,b in P): P.append(q)
        it=[(x,y,r.uniform(0,360),L) for x,y in P]
    elif mode<.60 or .86<=mode<.92: L=r.uniform(110,360) if r.random()<.8 else r.uniform(340,480); it=[(S/2+r.normal(0,45),S/2+r.normal(0,40),r.normal(0,22) if r.random()<.8 else r.uniform(0,360),L)] # una de sola, sovint a la mà
    elif mode<.86: # ventall a la mà
        n=nf or int(r.integers(2,8)); L=r.uniform(110,270); da=r.uniform(6,26); rad=L*r.uniform(.55,1.3); cx,cy=S/2+r.normal(0,30),S/2+r.normal(0,25)-L*.0; a0=r.normal(0,18); s=1 if r.random()<.85 else -1
        for i in range(n): a=a0+s*(i-(n-1)/2)*da; th=math.radians(a-90); b=math.radians(a0-90); it.append((cx+rad*(math.cos(th)-math.cos(b)),cy+rad*(math.sin(th)-math.sin(b)),a+r.normal(0,1.5),L*r.uniform(.98,1.02)))
    else: # pila desplaçada
        n=nf or int(r.integers(2,7)); L=r.uniform(120,240); th=r.uniform(0,6.28); st=L*r.uniform(.12,.5); a=r.uniform(0,360); it=[(S/2+(i-n/2)*st*math.cos(th),S/2+(i-n/2)*st*math.sin(th),a+r.normal(0,3),L) for i in range(n)]
    if mv!=(0,0,0,1): it=[(S/2+(x-S/2)*mv[3]+mv[0],S/2+(y-S/2)*mv[3]+mv[1],a+mv[2],L*mv[3]) for x,y,a,L in it]
    asp=r.uniform(.86,1.06); own=np.zeros((S,S),np.int32); own2=[]; allback=r.random()<.03; al=np.zeros((S,S),np.float32); CM=cmask(r)
    if hand and it: # palmell i dits de darrere, abans de les cartes
        x=np.mean([i[0] for i in it]); y=np.mean([i[1] for i in it]); L=it[0][3]; bw=L*r.uniform(.45,.7); by=y+L*r.uniform(.35,.6); bx=x+r.normal(0,L*.15); side=r.choice([-1,1])
        im=finger(r,im,None,(bx+side*L*.35,S+60),(bx+side*L*.12,by+bw*.2),bw,sk)
        for k in range(int(r.integers(2,5))): yy=by-L*(.05+.16*k); im=finger(r,im,None,(bx+side*L*.3,yy+L*.12),(bx-side*L*r.uniform(.36,.52),yy),L*r.uniform(.12,.17),sk)
        info=(bx,by,L,side)
    for i,(x,y,a,L) in enumerate(it,1):
        s=L/CH; isb=not faces and (allback or r.random()<.05); c=tint(r,faces[i-1]) if faces else tint(r,bk(r)) if isb else (face(r) if deck is None else tint(r,deck[r.integers(len(deck))]))
        A=np.vstack([cv2.getRotationMatrix2D((CW/2,CH/2),-a,s),[0,0,1]]); A[0,2]+=x-CW/2; A[1,2]+=y-CH/2; M=H@A@np.diag([asp,1,1])
        cc=cv2.GaussianBlur(c,(0,0),.35/s) if s<.45 else c; cm=CM; 
        if r.random()<.35: cc,cm=bend(r,cc,CM)
        m=cv2.warpPerspective(cm,M,(S,S),flags=cv2.INTER_LINEAR).astype(np.float32)/255
        q=cv2.perspectiveTransform(np.float32([[[CW/2,CH/2],[CW/2,0],[CW/2,CH],[0,CH/2],[CW,CH/2],[0,0],[CW,0],[CW,CH],[0,CH]]]),M)[0]
        if m.max()<.5: own2.append(None); continue
        w=cv2.warpPerspective(cc,M,(S,S),flags=cv2.INTER_LINEAR).astype(np.float32); o=r.uniform(.5,3); sh=cv2.GaussianBlur(cv2.warpAffine(m,np.float32([[1,0,o],[0,1,o]]),(S,S)),(0,0),r.uniform(.6,4))
        if r.random()<.3: g=np.linspace(r.uniform(.75,1.05),r.uniform(.75,1.1),S,dtype=np.float32); w*=(g[None,:,None] if r.random()<.5 else g[:,None,None]) # corbada
        im*=(1-sh*r.uniform(.05,.5))[...,None]; im=im*(1-m[...,None])+w*m[...,None]; own[m>.5]=i; own2.append(None if isb else (q,abs(cv2.contourArea(q[5:])),c))
    im=im.copy()
    if mt:
        for x,y,sd in mans:
            for k in range(1 if r.random()<.8 else 2):
                if r.random()<.88: Y=y+L*r.uniform(-.3,.3); im=finger(r,im,own,(x+sd*L*r.uniform(.6,.95),Y+L*r.uniform(-.35,.35)),(x+sd*L*r.uniform(-.12,.28),Y),L*r.uniform(.11,.2),sk)
    if info: # polze i dits per davant
        bx,by,L,side=info; n=1 if r.random()<.75 else int(r.integers(2,5))
        for k in range(n): ty=by-L*r.uniform(.0,.3)-k*L*.15; im=finger(r,im,own,(bx+side*L*r.uniform(.3,.6),by+L*r.uniform(.05,.3)-k*L*.1),(bx+side*L*r.uniform(-.2,.2),ty),L*r.uniform(.13,.2),sk)
    elif it and r.random()<.25:
        x,y,_,L=it[r.integers(len(it))]; an=r.uniform(0,6.28)
        for k in range(int(r.integers(1,4))): im=finger(r,im,own,(x+S*.7*math.cos(an)+k*L*.18,y+S*.7*math.sin(an)),(x+L*.35*math.cos(an)+k*L*.18,y+L*.35*math.sin(an)),L*r.uniform(.13,.2),sk)
    im=im*(1+noise(r,2.5,2.5,r.uniform(0,.14)))[...,None]*r.uniform(.4,1.2)*(1+r.normal(0,.08,3).astype(np.float32))
    if r.random()<.3: q=np.zeros((S,S),np.float32); cv2.fillPoly(q,[(r.uniform(-50,S+50,(4,2))).astype(int)],1.); im*=(1-cv2.GaussianBlur(q,(0,0),r.uniform(1,14))*r.uniform(.2,.6))[...,None]
    if r.random()<.2: q=np.zeros((S,S),np.float32); cv2.ellipse(q,tuple(int(v) for v in r.uniform(40,S-40,2)),(int(r.uniform(10,60)),int(r.uniform(6,30))),r.uniform(0,180),0,360,1.,-1); im+=(cv2.GaussianBlur(q,(0,0),r.uniform(5,16))*r.uniform(40,170))[...,None] # reflex
    if r.random()<.25: # moviment
        k=int(r.uniform(3,13)); K=np.zeros((k,k),np.float32); a=r.uniform(0,3.14); cv2.line(K,(int(k/2-k/2*math.cos(a)),int(k/2-k/2*math.sin(a))),(int(k/2+k/2*math.cos(a)),int(k/2+k/2*math.sin(a))),1.); im=cv2.filter2D(im,-1,K/max(K.sum(),1))
    elif r.random()<.45: im=cv2.GaussianBlur(im,(0,0),r.uniform(.4,1.7))
    im+=r.normal(0,r.uniform(0,8),im.shape).astype(np.float32); im=np.clip(im,0,255).astype(np.uint8)
    if r.random()<.4: im=cv2.imdecode(cv2.imencode('.jpg',im,[1,int(r.uniform(45,92))])[1],1)
    out=[]
    for i,o in enumerate(own2,1):
        if o is None: continue
        q,f,c=o; ys,xs=np.nonzero(own==i)
        if len(xs)<max(80,.2*f): continue
        cx,cy=xs.mean(),ys.mean()
        if own[int(cy),int(cx)]!=i: d=cv2.distanceTransform((own==i).astype(np.uint8),cv2.DIST_L2,3); cy,cx=divmod(int(np.argmax(d)),S)
        v=q[1]-q[2]; out.append(dict(x=float(cx),y=float(cy),cx=float(q[0][0]),cy=float(q[0][1]),l=float(np.hypot(*v)),w=float(np.hypot(*(q[3]-q[4]))),a=math.atan2(v[1],v[0]),vis=len(xs)/f,q=q,c=c,k=i-1))
    return im,out
if __name__=='__main__':
    import time; t=time.time(); o=[]
    for s in range(24):
        im,p=sample(4000+s,mode=2)
        for z in p:
            L,W,a=z['l'],z['w'],math.degrees(z['a']); cv2.polylines(im,[cv2.boxPoints(((z['cx'],z['cy']),(L,W),a)).astype(int)],True,(0,230,0),1); cv2.circle(im,(int(z['x']),int(z['y'])),4,(255,0,255),-1)
        o.append(im)
    print((time.time()-t)/24); cv2.imwrite('g4.jpg',cv2.resize(np.vstack([np.hstack(o[k:k+8]) for k in range(0,24,8)]),None,fx=.65,fy=.65,interpolation=cv2.INTER_AREA))
