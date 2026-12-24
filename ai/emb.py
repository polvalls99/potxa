import torch,numpy as np,time,sys
import torch.nn as nn
from net import cbr,DS
from emb_gen import batch,EW,EH
class Emb(nn.Module):
    def __init__(s,d=64):
        super().__init__(); s.b=nn.Sequential(cbr(3,16,3,2),DS(16,32),DS(32,64,2),DS(64,64,1,5),DS(64,96,2),DS(96,96,1,5),DS(96,96),DS(96,128,2),DS(128,128),cbr(128,32,1)); s.f=nn.Linear(32*6*4,d)
    def forward(s,x): return nn.functional.normalize(s.f(s.b(x).flatten(1)),dim=1)
def prep(a): # (n,h,w,3) uint8 → sense color de la llum ni contrast
    x=torch.from_numpy(np.ascontiguousarray(a)).float().permute(0,3,1,2)/255; x=x-x.mean((2,3),keepdim=True); return x/(x.pow(2).mean((1,2,3),keepdim=True).sqrt()+1e-3)
class D(torch.utils.data.IterableDataset):
    def __iter__(s):
        i=(int(time.time())%10**8)*100+torch.utils.data.get_worker_info().id*10**10
        while 1:
            i+=1; yield batch(i)
def ev(e,V):
    e.eval(); ok=n=0; pos=[];neg=[]; f=[0]*13; g=[0]*13
    with torch.no_grad():
        for T,Q in V:
            S=e(prep(Q))@e(prep(T)).T; p=S.argmax(1).numpy(); y=np.arange(len(p)); ok+=(p==y).sum(); n+=len(p); d=S.diagonal().numpy(); pos+=list(d); neg+=list((S-2*torch.eye(len(p))).max(1)[0].numpy())
            for k in y: g[k%12+1]+=1; f[k%12+1]+=p[k]!=k
    pos,neg=np.array(pos),np.array(neg); t=np.quantile(neg,.999); return f'encert {ok/n:.4f} | llindar per 1/1000 falses {t:.2f}: en passen {np.mean(pos>t):.3f} | fallades per número '+' '.join(f'{k}:{f[k]}' for k in range(1,13))
if __name__=='__main__':
    N,lr,dst=int(sys.argv[1]),float(sys.argv[2]),sys.argv[3]; torch.set_num_threads(1); n=Emb(); 
    if len(sys.argv)>4: n.load_state_dict(torch.load(sys.argv[4],weights_only=True))
    ls=nn.Parameter(torch.tensor(np.log(14.),dtype=torch.float32)); V=[batch(9*10**8+k) for k in range(40)]; print(sum(p.numel() for p in n.parameters()))
    op=torch.optim.AdamW([*n.parameters(),ls],lr,weight_decay=1e-3); sc=torch.optim.lr_scheduler.OneCycleLR(op,lr,N,pct_start=.08); dl=iter(torch.utils.data.DataLoader(D(),batch_size=None,num_workers=1,prefetch_factor=8)); ema={k:v.clone() for k,v in n.state_dict().items()}; t0=time.time(); A=0
    for i in range(1,N+1):
        T,Q=next(dl); n.train(); z=n(prep(np.concatenate([np.asarray(T),np.asarray(Q)]))); t,q=z[:48],z[48:]; S=q@t.T; s=ls.exp().clamp(max=60); y=torch.arange(48)
        l=(nn.functional.cross_entropy(S*s,y)+nn.functional.cross_entropy(S.T*s,y))/2; hn=(S-3*torch.eye(48)).max(1)[0]; l=l+.5*(torch.relu(.85-S.diagonal()).mean()+torch.relu(hn-.35).mean())
        op.zero_grad(); l.backward(); nn.utils.clip_grad_norm_(n.parameters(),5); op.step(); sc.step(); A+=l.item(); d=min(.998,i/(i+20))
        for k,v in n.state_dict().items(): ema[k]=v.clone() if v.dtype==torch.int64 else ema[k]*d+v*(1-d)
        if i%200==0: print(i,round(A/200,3),round(time.time()-t0),flush=True); A=0
        if i%1500==0 or i==N: e=Emb(); e.load_state_dict(ema); torch.save(ema,dst); print(ev(e,V),flush=True)
