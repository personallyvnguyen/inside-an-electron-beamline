# export.py <tag> <size> <out folder>: baked passes + shapes -> scene.bin, atlas-4096.webp, atlas-2048.webp, pano.webp (numpy, Pillow; the pano's EXR comes as .npy)
import numpy as np,sys,glob,json,gzip,os
from PIL import Image
tag,S,O=sys.argv[1],int(sys.argv[2]),sys.argv[3]; os.makedirs(O,exist_ok=True); E=float(os.environ.get('EXPO','1'))
f=['dn']; enc=lambda x:(np.clip(x*E/(1+x*E),0,1)**(1/2.2)*255+.5).astype('u1')
im=Image.fromarray(np.load(f'out/{tag}-{S}-dn.npy')); 
for s,q in ((4096,94),(2048,92)):
    if s<=S: (im if s==S else im.resize((s,s),Image.BOX)).save(f'{O}/atlas-{s}.webp',quality=q,method=6)
p=np.load(f'out/{tag}-pano.npy'); Image.fromarray(enc(p)).resize((512,256),Image.BOX).save(f'{O}/pano.webp',quality=90)
d=np.load('geo.npz');a=np.load('out/atlas.npz'); F=d['F'][a['keep']]; use=np.unique(F); mp=np.full(len(d['V']),-1); mp[use]=np.arange(len(use)); F=mp[F]; V=d['V'][use];N=d['N'][use];uv=a['uv'][use]
mats=[str(x) for x in d['mats']]; g=dict(alu=(.6,.4),alu_cut=(.6,.4),milled=(.66,.34),cast=(.6,.5),steel=(.58,.2),chrome=(.66,.1),bolt=(.56,.26),zinc=(.6,.35),brass=(.4,.3),galv=(.5,.5),sheet=(.7,.3),sheet_in=(.6,.35),copper=(.5,.28),braze=(.4,.4),blue=(.05,.25),turq=(.05,.28),glass=(.06,.03),acryl=(.05,.15),floor=(.045,.3),black_an=(.04,.3)); vm=np.zeros(len(d['V']),int); vm[d['F'].ravel()]=np.repeat(d['M'],3); vm=vm[use]
mr=np.array([[int(255*x) for x in g.get(m,(0,1))] for m in mats],'u1')[vm]
lo,hi=V.min(0),V.max(0); P=np.zeros((len(V),4),'<u2'); P[:,:3]=np.round((V-lo)/(hi-lo)*65535); n=np.zeros((len(V),4),'i1'); n[:,:3]=np.round(N*127); n[:,3]=0; u=np.round(np.clip(uv,0,1)*65535).astype('<u2')
# triangles in the order of the patches; differences pack better
h=json.dumps(dict(n=len(V),t=len(F),lo=lo.tolist(),hi=hi.tolist(),exposure=E)).encode(); h+=b' '*((4-len(h)%4)%4)
raw=np.array([len(h)],'<u4').tobytes()+h+P.tobytes()+u.tobytes()+n.tobytes()+mr.tobytes()+(b'\0'*((4-(len(V)*2)%4)%4))+F.astype('<u4').tobytes(); open(f'{O}/scene.bin.gz','wb').write(gzip.compress(raw,9,mtime=0)); print('passes',len(f),'vertices',len(V),'triangles',len(F),{q:round(os.path.getsize(f'{O}/{q}')/1e6,2) for q in sorted(os.listdir(O))})
