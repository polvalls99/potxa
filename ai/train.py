import torch,numpy as np,time,sys,cv2
from gen import sample,S
from net import Net
G=S//4
def enc(p):
    h=np.zeros((G,G),np.float32); yy,xx=np.mgrid[:G,:G]
    for x,y in p:
        cx,cy=x/4-.5,y/4-.5; g=np.exp(-((xx-cx)**2+(yy-cy)**2)/(2*1.15**2)); 
        ix,iy=int(round(min(max(cx,0),G-1))),int(round(min(max(cy,0),G-1))); g[iy,ix]=1; h=np.maximum(h,g)
    return h
class D(torch.utils.data.IterableDataset):
    def __iter__(s):
        w=torch.utils.data.get_worker_info(); i=int(time.time())*1000%10**9*7+w.id*10**10
        while 1:
            i+=1
            try: im,p=sample(i)
            except Exception: continue
            yield torch.from_numpy(im.transpose(2,0,1).copy()),torch.from_numpy(enc(p).astype(np.float32))[None]
def dec(h,t=.35):
    m=torch.nn.functional.max_pool2d(h,3,1,1); return (h==m)&(h>t)
if __name__=='__main__':
    N=int(sys.argv[1]); torch.set_num_threads(1)
    n=Net().to(memory_format=torch.channels_last); print('params',sum(p.numel() for p in n.parameters()))
    val=[sample(5*10**8+k) for k in range(300)]; VX=torch.from_numpy(np.stack([v[0].transpose(2,0,1) for v in val])).float()/127.5-1; VN=np.array([len(v[1]) for v in val])
    dl=iter(torch.utils.data.DataLoader(D(),batch_size=12,num_workers=1,prefetch_factor=8))
    op=torch.optim.AdamW(n.parameters(),3e-3,weight_decay=1e-3); sc=torch.optim.lr_scheduler.OneCycleLR(op,4e-3,N,pct_start=.1)
    ema={k:v.clone() for k,v in n.state_dict().items()}; t0=time.time(); L=0
    for i in range(1,N+1):
        x,y=next(dl); x=(x.float()/127.5-1).to(memory_format=torch.channels_last); p=torch.sigmoid(n(x)).clamp(1e-4,1-1e-4); pos=(y>.999).float()
        l=-(pos*(1-p)**2*p.log()+(1-pos)*(1-y)**4*p**2*(1-p).log()).sum()/pos.sum().clamp(min=1)
        op.zero_grad(); l.backward(); torch.nn.utils.clip_grad_norm_(n.parameters(),5); op.step(); sc.step(); L+=l.item()
        d=min(.998,i/(i+20)); 
        for k,v in n.state_dict().items(): ema[k]=v.clone() if v.dtype==torch.int64 else ema[k]*d+v*(1-d)
        if i%50==0: print(i,round(L/50,3),round(time.time()-t0),flush=True); L=0
        if i%500==0 or i==N:
            e=Net(); e.load_state_dict(ema); e.eval(); torch.save(ema,'m.pth')
            with torch.no_grad(): c=torch.cat([dec(torch.sigmoid(e(VX[k:k+25]))).sum((1,2,3)) for k in range(0,300,25)]).numpy()
            print('VAL exact',(c==VN).mean().round(3),'±1',(abs(c-VN)<=1).mean().round(3),'mae',abs(c-VN).mean().round(3),flush=True)
