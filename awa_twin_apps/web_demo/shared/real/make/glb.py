"""glb.py <folder>: line.npz -> glTF 2.0 files: machine.glb (all without the bunker), bunker.glb, and one file for each part.
Metres; x along the beam from the cathode, y up, the aisle at -z (as the website's scene). Node "<name>": the part cut open; "<name>, lid": the
side taken off. Surfaces are plain PBR values, read out of mats.py; the computed light of the website is not in these files."""
import numpy as np,json,struct,re,sys,os
O=sys.argv[1]; os.makedirs(O,exist_ok=True); d=np.load('line.npz'); V,F,C,M,NN,part,lid=(d[k] for k in ('V','F','C','M','N','part','lid')); mats=[str(x) for x in d['mats']]; names=[str(x) for x in d['names']]
src=open('mats.py').read(); col={}
for k,kind,c,r in re.findall(r"A\('(\w+)',(metal|paint)\('\w+',\(([\d., ]+)\),([\d.]+)",src): col[k]=([float(x) for x in c.split(',') if x.strip()],float(r),1. if kind=='metal' else 0.)
hand=dict(copper=((.75,.36,.19),.3,1),copper_in=((.76,.49,.37),.2,1),copper_cut=((.76,.42,.27),.32,1),foil=((.8,.8,.8),.3,1),glass=((1,1,1),.02,0),acryl=((.8,.86,.84),.1,0),bore=((.055,.055,.052),.5,1),hole=((.05,.05,.045),.9,0),stripes=((.62,.46,.02),.5,0),wall=((.7,.72,.68),.7,0),ceil=((.56,.56,.52),.7,0),floor=((.32,.355,.33),.3,0),lamp=((.9,1,.9),.5,0),label_blue=((.05,.18,.45),.4,0),label_orange=((.65,.24,.04),.4,0),label_white=((.72,.71,.67),.4,0))
for k,v in hand.items(): col[k]=(list(v[0]),v[1],float(v[2]))
print('without a value of their own (grey):',[m for m in mats if m not in col]); pc=part[C]; fo=np.unique(F[M==mats.index('foil')]); V=V.astype('f4').copy(); NN=NN.astype('f4').copy(); r=np.hypot(V[fo,1],V[fo,2])[:,None]; NN[fo]=np.c_[np.zeros(len(fo)),V[fo,1:]/r]; V[fo,1:]*=.031/r
W=np.c_[V[:,0],V[:,2],-V[:,1]].astype('f4'); N=np.c_[NN[:,0],NN[:,2],-NN[:,1]]
def write(path,groups):   # groups: name -> faces' indices; quantized: positions 16 bit a part and material, normals 8 bit
    b=bytearray(); J=dict(asset=dict(version='2.0',generator='glb.py',copyright='CC BY 4.0; sources and what is inferred: README.md'),extensionsUsed=['KHR_mesh_quantization'],extensionsRequired=['KHR_mesh_quantization'],scene=0,scenes=[dict(nodes=[])],nodes=[],meshes=[],materials=[],accessors=[],bufferViews=[],buffers=[]); mi={}
    def put(a,target,stride=None):
        b.extend(b'\0'*(-len(b)%4)); v=dict(buffer=0,byteOffset=len(b),byteLength=a.nbytes,target=target); v.update(byteStride=stride) if stride else 0; b.extend(a.tobytes()); J['bufferViews'].append(v); return len(J['bufferViews'])-1
    def acc(v,ct,n,t,**k): J['accessors'].append(dict(bufferView=v,componentType=ct,count=n,type=t,**k)); return len(J['accessors'])-1
    for name,ix in groups.items():
        f=F[ix]; P=W[np.unique(f)]; lo=P.min(0); s=float(max((P.max(0)-lo).max(),1e-6)); prim=[]
        for m in np.unique(M[ix]):
            g=f[M[ix]==m]; use,inv=np.unique(g,return_inverse=True); q=np.zeros((len(use),4),'<u2'); q[:,:3]=np.round((W[use]-lo)/s*65535); n=np.zeros((len(use),4),'i1'); n[:,:3]=np.round(N[use]/np.maximum(np.linalg.norm(N[use],axis=1,keepdims=True),1e-9)*127)
            i=inv.reshape(-1).astype('<u4' if len(use)>65535 else '<u2')
            if m not in mi:
                c,ro,me=col.get(mats[m],([.4,.4,.4],.5,0.)); x=dict(name=mats[m],pbrMetallicRoughness=dict(baseColorFactor=c+[.18 if mats[m] in('glass','acryl') else 1],roughnessFactor=ro,metallicFactor=me)); x.update(alphaMode='BLEND',doubleSided=True) if mats[m] in('glass','acryl') else 0; x.update(emissiveFactor=[.9,1,.9]) if mats[m]=='lamp' else 0; mi[m]=len(J['materials']); J['materials'].append(x)
            A=dict(POSITION=acc(put(q,34962,8),5123,len(use),'VEC3',normalized=True,min=q[:,:3].min(0).tolist(),max=q[:,:3].max(0).tolist()),NORMAL=acc(put(n,34962,4),5120,len(use),'VEC3',normalized=True)); prim.append(dict(attributes=A,indices=acc(put(i,34963),5125 if i.dtype.itemsize==4 else 5123,len(i),'SCALAR'),material=mi[m]))
        J['meshes'].append(dict(name=name,primitives=prim)); J['nodes'].append(dict(name=name,mesh=len(J['meshes'])-1,translation=lo.tolist(),scale=[s]*3)); J['scenes'][0]['nodes'].append(len(J['nodes'])-1)
    b.extend(b'\0'*(-len(b)%4)); J['buffers']=[dict(byteLength=len(b))]; j=json.dumps(J,separators=(',',':')).encode(); j+=b' '*(-len(j)%4)
    open(path,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(j)+len(b))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(b),b'BIN\0')+b); return os.path.getsize(path)/1e6
nm=lambda n:n[2:] if n.startswith('E:') else n[2:]+', cables' if n.startswith('W:') else n
G={}
for p in np.unique(pc):
    for l in (0,1):
        ix=np.where((pc==p)&(lid[C]==l))[0]
        if len(ix): k=nm(names[p])+(', lid' if l else ''); G.setdefault(k,[]).append(ix)
G={k:np.concatenate(v) for k,v in G.items()}; BUNK=set(json.loads(os.environ.get('BUNKER','[]'))); print({k:len(v) for k,v in G.items() if ', ' not in k})
if BUNK:
    print('machine.glb MB',round(write(f'{O}/machine.glb',{k:v for k,v in G.items() if k.split(', lid')[0] not in BUNK}),1)); print('bunker.glb MB',round(write(f'{O}/bunker.glb',{k:v for k,v in G.items() if k.split(', lid')[0] in BUNK}),1)); os.makedirs(f'{O}/parts',exist_ok=True); tot=0
    for n in sorted({nm(x) for x in names if x.startswith('E:')}): tot+=write(f'{O}/parts/{n}.glb',{k:v for k,v in G.items() if k.split(',')[0]==n and 'cables' not in k})
    print('parts',len(os.listdir(f'{O}/parts')),'MB',round(tot,1))
