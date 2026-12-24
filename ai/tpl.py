import torch,numpy as np,cv2,json,sys
from emb2 import Emb,prep
from emb2_gen import EW,EH
from gen3 import DECK,CW,CH
DECK=list(np.load('/tmp/pol/pol.npy'))
e=Emb(); e.load_state_dict(torch.load(sys.argv[1],weights_only=True)); e.eval()
out=[]
def card(c,s=.96,dx=0,dy=0):
    A=np.float32([[s*EW/CW,0,EW/2*(1-s)+dx],[0,s*EH/CH,EH/2*(1-s)+dy]]); return cv2.warpAffine(cv2.GaussianBlur(c.astype(np.uint8),(0,0),1.2),A,(EW,EH),flags=cv2.INTER_AREA,borderValue=(90,110,130))
with torch.no_grad():
    for k,c in enumerate(DECK):
        f,w=e(prep(np.stack([card(c,s) for s in (.94,.97,1.)]))); w=w.mean(0); f=torch.nn.functional.normalize(f.mean(0),dim=1); out.append([k,torch.cat([f.flatten(),w]).tolist()])
json.dump(out,open(sys.argv[2],'w'))
cv2.imwrite('/tmp/lk/deck.jpg',np.vstack([np.hstack([DECK[s*12+i].astype(np.uint8) for i in range(12)]) for s in range(4)]))
