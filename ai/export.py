# export.py xarxa.pth mida.pth cards.bin. Fon la normalització dins de cada convolució i desa els pesos en float16.
import torch,numpy as np,sys; sys.path[:0]=[__import__('os').path.dirname(__file__)]
from net import Net
m=Net(); m.h=torch.nn.Conv2d(40,7,1); m.load_state_dict(torch.load(sys.argv[1],weights_only=True)); m.eval(); out=[]
def cb(s):
    c,b=s[0],s[1]; k=b.weight/torch.sqrt(b.running_var+b.eps); out.append((c.weight*k[:,None,None,None]).flatten()); out.append(b.bias-b.running_mean*k)
def ds(d): cb(d.d); cb(d.p)
with torch.no_grad():
    cb(m.stem); [ds(x) for x in m.a]; [ds(x) for x in m.b]; [ds(x) for x in m.c]; cb(m.cu); [ds(x) for x in m.b2]; cb(m.bu); [ds(x) for x in m.a2]; out+= [m.h.weight.flatten(),m.h.bias]
    from train3 import Head
    h=Head(); h.load_state_dict(torch.load(sys.argv[2],weights_only=True)); h.eval(); ds(h.d); ds(h.e); out+=[h.o.weight.flatten(),h.o.bias]
    v=torch.cat(out).numpy(); v.astype('<f2').tofile(sys.argv[3]); print(v.size,abs(v).max())
