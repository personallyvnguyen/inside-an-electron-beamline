# lineexport.py <tag> <out folder>: baked light + shapes -> line.json, <piece>.bin.gz, <piece>-4096|2048|1024.webp, <piece>-room.webp (axes stay Blender's; the page turns them)
import numpy as np,sys,json,gzip,os
from PIL import Image
tag,O=sys.argv[1:3]; os.makedirs(O,exist_ok=True); enc=lambda x:(np.clip(x/(1+x),0,1)**(1/2.2)*255+.5).astype('u1')
d=np.load('line.npz'); w=np.load('out/lineuv.npz'); V,F,C,M,NN=(d[k] for k in 'VFCMN'); mats=[str(x) for x in d['mats']]; names=[str(x) for x in d['names']]; uv,seen=w['uv'],w['seen']; gl=mats.index('glass')
g=dict(alu=(.6,.4),alu_cut=(.6,.4),milled=(.66,.34),milled_cut=(.66,.32),cast=(.6,.5),steel=(.58,.2),steel_cut=(.6,.3),chrome=(.66,.1),bolt=(.56,.26),zinc=(.6,.35),brass=(.4,.3),galv=(.5,.5),sheet=(.7,.3),sheet_in=(.6,.35),copper=(.5,.24),copper_in=(.55,.2),copper_cut=(.55,.32),iron_cut=(.33,.4),foil=(.74,.2),cathode=(.4,.24),braze=(.4,.4),blue=(.05,.25),turq=(.05,.28),red=(.05,.28),acryl=(.05,.15),floor=(.045,.3),black_an=(.04,.3))
# the household foil round two joints looked like a broken model (owner's coordinator, 27 Dec): it becomes a smooth sleeve, its light evened out
FO=mats.index('foil') if 'foil' in mats else -1; g['foil']=(.6,.3); V=V.copy(); NN=NN.copy(); fv=np.unique(F[M==FO]); PATCH=[]
for x0,x1 in ((8.2,8.5),(15.7,16.0)):
    q=fv[(V[fv,0]>x0)&(V[fv,0]<x1)]
    if len(q): r=np.hypot(V[q,1],V[q,2]); k=(.031/r)[:,None]; V[q,1:]*=k; n=V[q].copy(); n[:,0]=0; NN[q]=n/np.linalg.norm(n,axis=1,keepdims=True); PATCH.append((int(d['piece'][C][(F==q[0]).any(1)][0]),uv[q].min(0),uv[q].max(0)))
def even(im,lo,hi):   # im: 4096 x 4096 x 3, row 0 at v = 0; along the pipe one light, round it a soft change
    from scipy.ndimage import gaussian_filter1d as gf
    a=np.maximum(np.round(lo*4096).astype(int)+1,0); b=np.round(hi*4096).astype(int)-1; z=im[a[1]:b[1],a[0]:b[0]].astype(float); ax=1; m=np.median(z,axis=1-ax,keepdims=True); m=gf(m,z.shape[ax]/40,axis=ax,mode='nearest'); im[a[1]-3:b[1]+3,a[0]-3:b[0]+3]=np.pad((m*np.ones_like(z)+np.random.default_rng(1).normal(0,1.5,z.shape[:2])[...,None]).clip(0,255),((3,3),(3,3),(0,0)),mode='edge').astype('u1')
print('foil patches',[(p,((h-l)*4096).round()) for p,l,h in PATCH])
A=np.array([[int(255*x) for x in g.get(m,(0,1))] for m in mats],'u1'); AZ,EL=np.radians(22),np.radians(14); out=dict(**{'from':[float(np.sin(AZ)*np.cos(EL)),float(np.sin(EL)),float(-np.cos(AZ)*np.cos(EL))]},pieces=[]); E=[-6.2,3.3,6.45,9.70,12.13,15.0,20.6]; mid=[1.3,4.9,8.1,10.9,13.6,16.6]; tot=0
def planes(a,bits):   # differences, component after component, low bytes then high bytes
    q=np.diff(a.astype('i8'),axis=0,prepend=0).T.ravel(); return (q&255).astype('u1').tobytes()+(((q>>8)&255).astype('u1').tobytes() if bits==16 else b'')
el=np.array([names[i][2:] if names[i].startswith('E:') else names[i] if names[i].startswith('W:') else '' for i in d['part']])
for p in range(6):
    if not os.path.exists(f'out/{tag}{p}-4096-dn.npy'): print('no light yet for piece',p); continue
    px=np.load(f'out/{tag}{p}-4096-dn.npy').copy(); [even(px,l,h) for q,l,h in PATCH if q==p]; im=Image.fromarray(px[::-1]); [ (im if s==4096 else im.resize((s,s),Image.BOX)).save(f'{O}/{p}-{s}.webp',quality=q,method=6) for s,q in ((4096,88),(2048,86),(1024,84))]
    Image.fromarray(enc(np.load(f'out/{tag}{p}-pano.npy'))).resize((512,256),Image.BOX).save(f'{O}/{p}-room.webp',quality=90)
    keep=np.where((d['piece'][C]==p)&(seen[C]|(M==gl)))[0]; wire=np.array([m.startswith(('cable','hose')) for m in mats]); kind=np.where(M[keep]==gl,2,np.where(wire[M[keep]],3,d['fine'][C[keep]])); key=list(zip(el[C[keep]],d['lid'][C[keep]],kind)); u,inv=np.unique(np.array([f'{a}|{b}|{c}' for a,b,c in key]),return_inverse=True); o=np.lexsort((np.arange(len(keep)),inv)); keep=keep[o]; inv=inv[o]
    f=F[keep]; use,first=np.unique(f,return_index=True); use=use[np.argsort(first)]; mp=np.zeros(len(V),int); mp[use]=np.arange(len(use)); f=mp[f]; P=V[use]; lo,hi=P.min(0),P.max(0); n=len(use)
    vm=np.zeros(len(V),int); vm[F[keep].ravel()]=np.repeat(M[keep],3); z=np.diff(f.ravel().astype('i8'),prepend=0); z=np.where(z<0,-2*z-1,2*z)
    b=planes(np.round((P-lo)/(hi-lo)*65535),16)+planes(np.round(np.clip(uv[use],0,1)*65535),16)+planes(np.round(NN[use]*127),8)+A[vm[use]].tobytes(); b+=b'\0'*(-len(b)%4)+b''.join(((z>>s)&255).astype('u1').tobytes() for s in (0,8,16))
    open(f'{O}/{p}.bin.gz','wb').write(gzip.compress(b,9,mtime=0)); runs=[]
    for i,k in enumerate(u): s=np.where(inv==i)[0]; a,l,q=k.split('|'); runs.append([a,int(l),int(s[0]),len(s),['','fine','glass','wire'][int(q)]])
    out['pieces'].append({'id':p,'n':n,'t':len(f),'lo':lo.tolist(),'d':(hi-lo).tolist(),'mid':[mid[p],.22,-.85],'from':E[p],'to':E[p+1],'runs':runs}); print('piece',p,'vertices',n,'triangles',len(f),{q:round(os.path.getsize(f'{O}/{q}')/1e6,2) for q in sorted(os.listdir(O)) if q.startswith(str(p))})
out['wires']=json.load(open('out/wires.json')) if os.path.exists('out/wires.json') else {}; json.dump(out,open(f'{O}/line.json','w')); print('all MB',round(sum(os.path.getsize(f'{O}/{q}') for q in os.listdir(O))/1e6,1))
