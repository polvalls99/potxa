import torch,numpy as np,time,sys,math,os
import torch.nn as nn
from gen3 import sample,S
from net import Net
G=S//4
def model(): n=Net(); n.h=nn.Conv2d(40,7,1); return n
def enc(p):
    h=np.zeros((G,G),np.float32); t=np.zeros((7,G,G),np.float32); yy,xx=np.mgrid[:G,:G]; best=np.full((G,G),9.)
    for z in p:
        cx,cy=z['x']/4-.5,z['y']/4-.5; d=(xx-cx)**2+(yy-cy)**2; g=np.exp(-d/(2*1.4**2)); ix,iy=int(round(min(max(cx,0),G-1))),int(round(min(max(cy,0),G-1))); g[iy,ix]=1; h=np.maximum(h,g)
        m=(d<3)&(d<best); best[m]=d[m]; X=(xx*4+2)[m]; Y=(yy*4+2)[m]
        for k,v in enumerate([(z['cx']-X)/40,(z['cy']-Y)/40,math.log(z['l']/128),math.log(z['w']/83),math.cos(2*z['a']),math.sin(2*z['a']),1.]): t[k][m]=v
    return h,t
class D(torch.utils.data.IterableDataset):
    def __iter__(s):
        i=(int(time.time())%10**8)*100+torch.utils.data.get_worker_info().id*10**10
        while 1:
            i+=1
            try: im,p=sample(i)
            except Exception as e: continue
            h,t=enc(p); yield torch.from_numpy(im.transpose(2,0,1).copy()),torch.from_numpy(h.astype(np.float32))[None],torch.from_numpy(t)
def loss(o,y,t):
    p=torch.sigmoid(o[:,:1]).clamp(1e-4,1-1e-4); pos=(y>.999).float(); l=-(pos*(1-p)**2*p.log()+(1-pos)*(1-y)**4*p**2*(1-p).log()).sum()/pos.sum().clamp(min=1)
    m=t[:,6:]; w=torch.tensor([1,1,2,2,1.5,1.5]).view(1,6,1,1); g=(nn.functional.smooth_l1_loss(o[:,1:],t[:,:6],reduction='none',beta=.05)*m*w).sum()/m.sum().clamp(min=1); return l,g
def iou(a,b):
    import cv2
    ra=((a[0],a[1]),(a[2],a[3]),math.degrees(a[4])); rb=((b[0],b[1]),(b[2],b[3]),math.degrees(b[4])); q,pt=cv2.rotatedRectangleIntersection(ra,rb); i=cv2.contourArea(cv2.convexHull(pt)) if pt is not None and len(pt)>2 else 0; return i/(a[2]*a[3]+b[2]*b[3]-i)
def decode(o,t=.35):
    h=torch.sigmoid(o[0]); m=(nn.functional.max_pool2d(h[None,None],3,1,1)[0,0]==h)&(h>t); r=[]
    for y,x in m.nonzero().tolist(): v=o[1:,y,x].tolist(); r.append((x*4+2+v[0]*40,y*4+2+v[1]*40,128*math.exp(v[2]),83*math.exp(v[3]),math.atan2(v[5],v[4])/2,float(h[y,x])))
    return r
def evaluate(e,val):
    I=[];hit=tot=fp=0
    with torch.no_grad():
        for im,p in val:
            r=decode(e(torch.from_numpy(im.transpose(2,0,1).copy())[None].float()/127.5-1)[0]); used=set()
            for z in p:
                if z['vis']<.45: continue
                tot+=1; c=sorted(((iou(q,(z['cx'],z['cy'],z['l'],z['w'],z['a'])),k) for k,q in enumerate(r)),reverse=True)
                if c: I.append(c[0][0]); hit+=c[0][0]>.75; used.add(c[0][1])
                else: I.append(0)
            fp+=max(0,len(r)-len(p))
    return hit/tot,float(np.median(I)),fp/len(val)
if __name__=='__main__':
    N,src,lr,dst=int(sys.argv[1]),sys.argv[2],float(sys.argv[3]),sys.argv[4]; torch.set_num_threads(1); n=model(); w=torch.load(src,weights_only=True)
    if len(sys.argv)<=5: z=n.state_dict(); w['h.weight']=torch.cat([w['h.weight'][:1],z['h.weight'][1:]*.1]); w['h.bias']=torch.cat([w['h.bias'][:1],z['h.bias'][1:]*0])
    n.load_state_dict(w); n=n.to(memory_format=torch.channels_last); val=[sample(7*10**8+k) for k in range(200)]
    dl=iter(torch.utils.data.DataLoader(D(),batch_size=8,num_workers=1,prefetch_factor=10)); op=torch.optim.AdamW(n.parameters(),lr,weight_decay=1e-3); sc=torch.optim.lr_scheduler.OneCycleLR(op,lr,N,pct_start=.05); ema={k:v.clone() for k,v in n.state_dict().items()}; t0=time.time(); A=B=0
    for i in range(1,N+1):
        x,y,t=next(dl); o=n((x.float()/127.5-1).to(memory_format=torch.channels_last)); l,g=loss(o,y,t); op.zero_grad(); (l+2*g).backward(); nn.utils.clip_grad_norm_(n.parameters(),5); op.step(); sc.step(); A+=l.item(); B+=g.item(); d=min(.998,i/(i+20))
        for k,v in n.state_dict().items(): ema[k]=v.clone() if v.dtype==torch.int64 else ema[k]*d+v*(1-d)
        if i%100==0: print(i,round(A/100,3),round(B/100,3),round(time.time()-t0),flush=True); A=B=0
        if i%1000==0 or i==N: e=model(); e.load_state_dict(ema); e.eval(); torch.save(ema,dst); print('VAL contorn bo %.3f iou %.3f sobrants %.2f'%evaluate(e,val),flush=True)
