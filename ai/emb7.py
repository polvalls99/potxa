# Empremta per zones: la carta es divideix en 6×4 caselles i cadascuna té 16 nombres i un pes que diu si es veu bé.
import torch,numpy as np,time,sys,torch.nn as nn
from net import cbr,DS
from emb7_gen import batch,EW,EH
K=16
class Emb(nn.Module):
    def __init__(s):
        super().__init__(); s.b=nn.Sequential(cbr(3,24,3,2),DS(24,48),DS(48,80,2),DS(80,80,1,5),DS(80,80),DS(80,128,2),DS(128,128,1,5),DS(128,128),DS(128,160,2),DS(160,160),DS(160,160)); s.o=nn.Conv2d(160,K+1,1)
    def forward(s,x): y=s.o(s.b(x)).flatten(2).transpose(1,2); return nn.functional.normalize(y[...,:K],dim=2),torch.sigmoid(y[...,K])
def sim(q,wq,t,wt): return torch.einsum('ick,jck,ic,jc->ij',q,t,wq,wt)/(torch.einsum('ic,jc->ij',wq,wt)+.05)
def prep(a):
    x=torch.from_numpy(np.ascontiguousarray(a)).float().permute(0,3,1,2)/255; x=x-x.mean((2,3),keepdim=True); return x/(x.pow(2).mean((1,2,3),keepdim=True).sqrt()+1e-3)
class D(torch.utils.data.IterableDataset):
    def __iter__(s):
        i=(int(time.time())%10**8)*100+torch.utils.data.get_worker_info().id*10**10
        while 1:
            i+=1
            try: b=batch(i)
            except Exception as e: print('gen',e,flush=True); continue
            yield b
def ev(e,V):
    e.eval(); ok=n=0; B=[[0,0] for _ in range(4)]; f=[0]*13
    with torch.no_grad():
        for T,Q,M in V:
            q,wq=e(prep(Q)); t,wt=e(prep(T)); p=sim(q,wq,t,wt).argmax(1).numpy(); y=np.arange(len(p)); v=M.reshape(len(p),-1).mean(1)
            for k in y: b=min(3,max(0,int((v[k]-.35)/.2))); B[b][0]+=p[k]==k; B[b][1]+=1; f[k%12+1]+=p[k]!=k
            ok+=(p==y).sum(); n+=len(p)
    return f'encert {ok/n:.4f} | segons el que es veu '+' '.join(f'{c}:{a/max(1,b):.3f}' for c,(a,b) in zip(['<55%','55-75%','75-95%','tota'],B))+' | fallades '+' '.join(f'{k}:{f[k]}' for k in range(1,13))
if __name__=='__main__':
    N,lr,dst=int(sys.argv[1]),float(sys.argv[2]),sys.argv[3]; torch.set_num_threads(int(sys.argv[5]) if len(sys.argv)>5 else 1); n=Emb(); n.load_state_dict(torch.load(sys.argv[4],weights_only=True))
    if len(sys.argv)>4 and sys.argv[4]!='-': n.load_state_dict(torch.load(sys.argv[4],weights_only=True))
    ls=nn.Parameter(torch.tensor(np.log(14.),dtype=torch.float32)); V=[batch(9*10**8+k) for k in range(40)]; print(sum(p.numel() for p in n.parameters()),flush=True)
    op=torch.optim.AdamW([*n.parameters(),ls],lr,weight_decay=2e-3); sc=torch.optim.lr_scheduler.OneCycleLR(op,lr,N,pct_start=.08); dl=iter(torch.utils.data.DataLoader(D(),batch_size=None,num_workers=1,prefetch_factor=8)); ema={k:v.clone() for k,v in n.state_dict().items()}; t0=time.time(); A=0
    for i in range(1,N+1):
        T,Q,M=next(dl); n.train(); f,w=n(prep(np.concatenate([np.asarray(T),np.asarray(Q)]))); S=sim(f[48:],w[48:],f[:48],w[:48]); s=ls.exp().clamp(max=60); y=torch.arange(48)
        l=(nn.functional.cross_entropy(S*s,y)+nn.functional.cross_entropy(S.T*s,y))/2; hn=(S-3*torch.eye(48)).max(1)[0]; l=l+.5*(torch.relu(.85-S.diagonal()).mean()+torch.relu(hn-.35).mean())
        a=l+.25*nn.functional.binary_cross_entropy(w[48:].clamp(1e-4,1-1e-4),torch.as_tensor(np.asarray(M)).float().flatten(1).clamp(0,1))
        op.zero_grad(); a.backward(); nn.utils.clip_grad_norm_(n.parameters(),5); op.step(); sc.step(); A+=l.item(); d=min(.998,i/(i+20))
        for k,v in n.state_dict().items(): ema[k]=v.clone() if v.dtype==torch.int64 else ema[k]*d+v*(1-d)
        if i%200==0: print(i,round(A/200,3),round(time.time()-t0),flush=True); A=0
        if i%2000==0 or i==N: e=Emb(); e.load_state_dict(ema); torch.save(ema,dst); print(ev(e,V),flush=True)
