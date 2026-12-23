import torch,numpy as np,time,sys,os
from gen2 import sample,S
from net import Net
import torch.nn as nn
G=S//4
def model(): n=Net(); n.h=nn.Conv2d(40,7,1); return n
def enc(p):
    h=np.zeros((G,G),np.float32); c=np.full((G,G),-1,np.int64); yy,xx=np.mgrid[:G,:G]
    for x,y,k,_ in p:
        cx,cy=x/4-.5,y/4-.5; d=(xx-cx)**2+(yy-cy)**2; g=np.exp(-d/(2*1.3**2)); ix,iy=int(round(min(max(cx,0),G-1))),int(round(min(max(cy,0),G-1))); g[iy,ix]=1; h=np.maximum(h,g); c[d<=2.3]=k
    return h,c
class D(torch.utils.data.IterableDataset):
    def __iter__(s):
        i=int(time.time())*1000%10**9*7
        while 1:
            i+=1
            try: im,p=sample(i)
            except Exception as e: continue
            h,c=enc(p); yield torch.from_numpy(im.transpose(2,0,1).copy()),torch.from_numpy(h.astype(np.float32))[None],torch.from_numpy(c)
def peaks(o,t=.35): h=torch.sigmoid(o[:,:1]); m=nn.functional.max_pool2d(h,3,1,1); return ((h==m)&(h>t))[:,0],o[:,1:].argmax(1)
VAL=np.array([0,11,10,2,3,10])
if __name__=='__main__':
    N=int(sys.argv[1]); torch.set_num_threads(1); n=model(); w=torch.load(sys.argv[2],weights_only=True)
    if w['h.weight'].shape[0]!=7: z=n.state_dict(); w['h.weight']=torch.cat([w['h.weight'],z['h.weight'][1:]]); w['h.bias']=torch.cat([w['h.bias'],z['h.bias'][1:]*0])
    n.load_state_dict(w); n=n.to(memory_format=torch.channels_last)
    val=[sample(6*10**8+k) for k in range(200)]; VX=torch.from_numpy(np.stack([v[0].transpose(2,0,1) for v in val])).float()/127.5-1
    dl=iter(torch.utils.data.DataLoader(D(),batch_size=8,num_workers=1,prefetch_factor=8)); op=torch.optim.AdamW(n.parameters(),2e-3,weight_decay=1e-3); sc=torch.optim.lr_scheduler.OneCycleLR(op,float(sys.argv[3]),N,pct_start=.08)
    ema={k:v.clone() for k,v in n.state_dict().items()}; t0=time.time(); L=C=0
    for i in range(1,N+1):
        x,y,c=next(dl); o=n((x.float()/127.5-1).to(memory_format=torch.channels_last)); p=torch.sigmoid(o[:,:1]).clamp(1e-4,1-1e-4); pos=(y>.999).float()
        l=-(pos*(1-p)**2*p.log()+(1-pos)*(1-y)**4*p**2*(1-p).log()).sum()/pos.sum().clamp(min=1); ce=nn.functional.cross_entropy(o[:,1:],c,ignore_index=-1) if (c>=0).any() else 0*l
        op.zero_grad(); (l+ce).backward(); nn.utils.clip_grad_norm_(n.parameters(),5); op.step(); sc.step(); L+=l.item(); C+=float(ce); d=min(.997,i/(i+20))
        for k,v in n.state_dict().items(): ema[k]=v.clone() if v.dtype==torch.int64 else ema[k]*d+v*(1-d)
        if i%50==0: print(i,round(L/50,3),round(C/50,3),round(time.time()-t0),flush=True); L=C=0
        if i%500==0 or i==N:
            e=model(); e.load_state_dict(ema); e.eval(); torch.save(ema,sys.argv[4]); ok=tot=ex=0; fp=0
            with torch.no_grad():
                for k in range(200):
                    m,cl=peaks(e(VX[k:k+1])); q=[(int(b)*4+2,int(a)*4+2,int(cl[0,a,b])) for _,a,b in m.nonzero()]; gt=val[k][1]; s=0
                    for gx,gy,gk,_ in gt:
                        tot+=1; b=min(q,key=lambda z:(z[0]-gx)**2+(z[1]-gy)**2,default=None); ok+=b is not None and (b[0]-gx)**2+(b[1]-gy)**2<18**2 and b[2]==gk
                    ex+=sum(VAL[z[2]] for z in q)==sum(VAL[z[2]] for z in gt)
            print('VAL cartes ben llegides',round(ok/tot,3),'suma exacta',ex/200,flush=True)
