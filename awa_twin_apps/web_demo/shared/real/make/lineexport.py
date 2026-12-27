# lineexport.py <tag> <out folder>: baked light + shapes -> line.json, <piece>.bin.gz, <piece>-4096|2048|1024.webp, <piece>-room.webp (axes stay Blender's; the page turns them)
import numpy as np,sys,json,gzip,os
from PIL import Image
tag,O=sys.argv[1:3]; os.makedirs(O,exist_ok=True); enc=lambda x:(np.clip(x/(1+x),0,1)**(1/2.2)*255+.5).astype('u1')
d=np.load('line.npz'); w=np.load('out/lineuv.npz'); V,F,C,M,NN=(d[k] for k in 'VFCMN'); mats=[str(x) for x in d['mats']]; names=[str(x) for x in d['names']]; uv,seen=w['uv'],w['seen']; gl=mats.index('glass')
g=dict(alu=(.6,.4),alu_cut=(.6,.4),milled=(.66,.34),milled_cut=(.66,.32),cast=(.6,.5),steel=(.58,.2),steel_cut=(.6,.3),chrome=(.66,.1),bolt=(.56,.26),zinc=(.6,.35),brass=(.4,.3),galv=(.5,.5),sheet=(.7,.3),sheet_in=(.6,.35),copper=(.5,.24),copper_in=(.55,.2),copper_cut=(.55,.32),iron_cut=(.33,.4),foil=(.74,.2),cathode=(.4,.24),braze=(.4,.4),blue=(.05,.25),turq=(.05,.28),red=(.05,.28),acryl=(.05,.15),floor=(.045,.3),black_an=(.04,.3))
A=np.array([[int(255*x) for x in g.get(m,(0,1))] for m in mats],'u1'); AZ,EL=np.radians(22),np.radians(14); out=dict(**{'from':[float(np.sin(AZ)*np.cos(EL)),float(np.sin(EL)),float(-np.cos(AZ)*np.cos(EL))]},pieces=[]); E=[-6.2,3.3,6.45,9.70,12.13,15.0,20.6]; mid=[1.3,4.9,8.1,10.9,13.6,16.6]; tot=0
def planes(a,bits):   # differences, component after component, low bytes then high bytes
    q=np.diff(a.astype('i8'),axis=0,prepend=0).T.ravel(); return (q&255).astype('u1').tobytes()+(((q>>8)&255).astype('u1').tobytes() if bits==16 else b'')
el=np.array([names[i][2:] if names[i].startswith('E:') else names[i] if names[i].startswith('W:') else '' for i in d['part']])
for p in range(6):
    if not os.path.exists(f'out/{tag}{p}-4096-dn.npy'): print('no light yet for piece',p); continue
    im=Image.fromarray(np.load(f'out/{tag}{p}-4096-dn.npy')[::-1]); [ (im if s==4096 else im.resize((s,s),Image.BOX)).save(f'{O}/{p}-{s}.webp',quality=q,method=6) for s,q in ((4096,88),(2048,86),(1024,84))]
    Image.fromarray(enc(np.load(f'out/{tag}{p}-pano.npy'))).resize((512,256),Image.BOX).save(f'{O}/{p}-room.webp',quality=90)
    keep=np.where((d['piece'][C]==p)&(seen[C]|(M==gl)))[0]; wire=np.array([m.startswith(('cable','hose')) for m in mats]); kind=np.where(M[keep]==gl,2,np.where(wire[M[keep]],3,d['fine'][C[keep]])); key=list(zip(el[C[keep]],d['lid'][C[keep]],kind)); u,inv=np.unique(np.array([f'{a}|{b}|{c}' for a,b,c in key]),return_inverse=True); o=np.lexsort((np.arange(len(keep)),inv)); keep=keep[o]; inv=inv[o]
    f=F[keep]; use,first=np.unique(f,return_index=True); use=use[np.argsort(first)]; mp=np.zeros(len(V),int); mp[use]=np.arange(len(use)); f=mp[f]; P=V[use]; lo,hi=P.min(0),P.max(0); n=len(use)
    vm=np.zeros(len(V),int); vm[F[keep].ravel()]=np.repeat(M[keep],3); z=np.diff(f.ravel().astype('i8'),prepend=0); z=np.where(z<0,-2*z-1,2*z)
    b=planes(np.round((P-lo)/(hi-lo)*65535),16)+planes(np.round(np.clip(uv[use],0,1)*65535),16)+planes(np.round(NN[use]*127),8)+A[vm[use]].tobytes(); b+=b'\0'*(-len(b)%4)+b''.join(((z>>s)&255).astype('u1').tobytes() for s in (0,8,16))
    open(f'{O}/{p}.bin.gz','wb').write(gzip.compress(b,9,mtime=0)); runs=[]
    for i,k in enumerate(u): s=np.where(inv==i)[0]; a,l,q=k.split('|'); runs.append([a,int(l),int(s[0]),len(s),['','fine','glass','wire'][int(q)]])
    out['pieces'].append({'id':p,'n':n,'t':len(f),'lo':lo.tolist(),'d':(hi-lo).tolist(),'mid':[mid[p],.22,-.85],'from':E[p],'to':E[p+1],'runs':runs}); print('piece',p,'vertices',n,'triangles',len(f),{q:round(os.path.getsize(f'{O}/{q}')/1e6,2) for q in sorted(os.listdir(O)) if q.startswith(str(p))})
out['wires']=json.load(open('out/wires.json')) if os.path.exists('out/wires.json') else {}; json.dump(out,open(f'{O}/line.json','w')); print('all MB',round(sum(os.path.getsize(f'{O}/{q}') for q in os.listdir(O))/1e6,1))
