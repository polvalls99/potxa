import torch,torch.nn as nn
def cbr(i,o,k=3,s=1,g=1): return nn.Sequential(nn.Conv2d(i,o,k,s,k//2,groups=g,bias=False),nn.BatchNorm2d(o),nn.ReLU(True))
class DS(nn.Module): # depthwise 5x5/3x3 + pointwise, residual when shapes match
    def __init__(s,i,o,st=1,k=3):
        super().__init__(); s.d=cbr(i,i,k,st,i); s.p=cbr(i,o,1); s.r=(i==o and st==1)
    def forward(s,x): y=s.p(s.d(x)); return x+y if s.r else y
class Net(nn.Module):
    def __init__(s):
        super().__init__()
        s.stem=cbr(3,16,3,2)
        s.a=nn.Sequential(DS(16,40,2),DS(40,40),DS(40,40,1,5))
        s.b=nn.Sequential(DS(40,80,2),DS(80,80,1,5),DS(80,80,1,5))
        s.c=nn.Sequential(DS(80,128,2),DS(128,128,1,5),DS(128,128,1,5),DS(128,128,1,5))
        s.cu=cbr(128,80,1); s.b2=nn.Sequential(DS(80,80,1,5),DS(80,80))
        s.bu=cbr(80,40,1); s.a2=nn.Sequential(DS(40,40,1,5),DS(40,40),DS(40,40))
        s.h=nn.Conv2d(40,1,1); nn.init.constant_(s.h.bias,-3.)
    def forward(s,x):
        up=lambda t: nn.functional.interpolate(t,scale_factor=2,mode='nearest')
        a=s.a(s.stem(x)); b=s.b(a); c=s.c(b)
        b=s.b2(b+up(s.cu(c))); a=s.a2(a+up(s.bu(b))); return s.h(a)
