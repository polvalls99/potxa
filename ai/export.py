# export.py detector.pth empremta.pth cards.bin. Fon la normalització dins de cada convolució i desa els pesos de les dues xarxes en float16.
import torch,numpy as np,sys; sys.path[:0]=[__import__('os').path.dirname(__file__)]
from net import Net
from emb import Emb
out=[]
def cb(s):
    c,b=s[0],s[1]; k=b.weight/torch.sqrt(b.running_var+b.eps); out.append((c.weight*k[:,None,None,None]).flatten()); out.append(b.bias-b.running_mean*k)
def ds(d): cb(d.d); cb(d.p)
with torch.no_grad():
    m=Net(); m.h=torch.nn.Conv2d(40,7,1); m.load_state_dict(torch.load(sys.argv[1],weights_only=True)); m.eval()
    cb(m.stem); [ds(x) for x in m.a]; [ds(x) for x in m.b]; [ds(x) for x in m.c]; cb(m.cu); [ds(x) for x in m.b2]; cb(m.bu); [ds(x) for x in m.a2]; out+=[m.h.weight.flatten(),m.h.bias]
    n=sum(v.numel() for v in out); e=Emb(); e.load_state_dict(torch.load(sys.argv[2],weights_only=True)); e.eval(); cb(e.b[0]); [ds(x) for x in e.b[1:-1]]; cb(e.b[-1]); out+=[e.f.weight.flatten(),e.f.bias]
    v=torch.cat(out).numpy(); open(sys.argv[3],'wb').write(np.uint32(n).tobytes()+v.astype('<f2').tobytes()); print(n,v.size-n,abs(v).max())
