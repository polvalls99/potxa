# Segona part: mida i inclinació de cada carta, sobre la xarxa ja entrenada (que no es toca).
import torch,numpy as np,time,sys,math,cv2
import torch.nn as nn, gen2
from net import DS
from train2 import model
G=96
class Head(nn.Module):
    def __init__(s): super().__init__(); s.d=DS(40,48,1,5); s.e=DS(48,48,1,5); s.o=nn.Conv2d(48,3,1)
    def forward(s,x): return s.o(s.e(s.d(x)))
def feat(n,x):
    up=lambda t: nn.functional.interpolate(t,scale_factor=2,mode='nearest'); a=n.a(n.stem(x)); b=n.b(a); c=n.c(b); b=n.b2(b+up(n.cu(c))); return n.a2(a+up(n.bu(b)))
def sample(seed):
    # recupera la geometria de cada carta interceptant la homografia
    rec=[]; w0=cv2.warpPerspective
    def w(src,M,*a,**k):
        if src is gen2.MASK: rec.append(M.copy())
        return w0(src,M,*a,**k)
    gen2.cv2.warpPerspective=w
    try: im,p=gen2.sample(seed)
    finally: gen2.cv2.warpPerspective=w0
    out=[]
    for x,y,k,v in p:
        best=None
        for M in rec:
            q=cv2.perspectiveTransform(np.float32([[[78,120],[78,0],[78,240],[0,120],[156,120]]]),M)[0]; d=np.hypot(*(q[0]-(x,y)))
            if best is None or d<best[0]: best=(d,q)
        d,q=best; L=np.hypot(*(q[1]-q[2])); W=np.hypot(*(q[3]-q[4])); s=math.sqrt(L*W*240/156)
        if v>.75 and d<.08*s: t=math.atan2(q[1][1]-q[2][1],q[1][0]-q[2][0]); out.append((x,y,s/384,t))
    return im,out
class D(torch.utils.data.IterableDataset):
    def __iter__(s):
        i=int(time.time())*1000%10**9*3
        while 1:
            i+=1
            try: im,p=sample(i)
            except Exception: continue
            t=np.zeros((4,G,G),np.float32)
            for x,y,L,a in p:
                X,Y=int(x/4),int(y/4)
                for j in(-1,0,1):
                    for k in(-1,0,1):
                        if 0<=X+k<G and 0<=Y+j<G: t[:,Y+j,X+k]=(math.log(L*3),math.cos(2*a),math.sin(2*a),1)
            yield torch.from_numpy(im.transpose(2,0,1).copy()),torch.from_numpy(t)
if __name__=='__main__':
    torch.set_num_threads(1); N=int(sys.argv[1]); n=model(); n.load_state_dict(torch.load(sys.argv[2],weights_only=True)); n.eval(); h=Head(); (len(sys.argv)>4 and h.load_state_dict(torch.load(sys.argv[4],weights_only=True))); op=torch.optim.AdamW(h.parameters(),3e-3); sc=torch.optim.lr_scheduler.OneCycleLR(op,5e-3,N); dl=iter(torch.utils.data.DataLoader(D(),batch_size=8,num_workers=1,prefetch_factor=8)); t0=time.time(); S=[]
    for i in range(1,N+1):
        x,t=next(dl)
        with torch.no_grad(): f=feat(n,x.float()/127.5-1)
        o=h(f); m=t[:,3:]; l=(nn.functional.smooth_l1_loss(o,t[:,:3],reduction='none',beta=.1)*m).sum()/m.sum().clamp(min=1); op.zero_grad(); l.backward(); op.step(); sc.step()
        with torch.no_grad(): m=t[:,3]>0; S.append(((o[:,0]-t[:,0])[m].abs().mean().item(),(torch.atan2(o[:,2],o[:,1])[m]-torch.atan2(t[:,2],t[:,1])[m]+math.pi).remainder(2*math.pi).sub(math.pi).abs().mean().item()/2*180/math.pi))
        if i%50==0: print(i,'mida ±%.1f%%  angle ±%.1f°'%(100*np.nanmean([s[0] for s in S]),np.nanmean([s[1] for s in S])),round(time.time()-t0),flush=True); S=[]
        if i%250==0 or i==N: torch.save(h.state_dict(),sys.argv[3])
