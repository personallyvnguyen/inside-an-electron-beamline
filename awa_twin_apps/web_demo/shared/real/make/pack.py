# pack.py <size>: places every seen patch in one square texture -> atlas.npz (uv per corner, 0 to 1), drops what nobody can see
import numpy as np,sys
S=int(sys.argv[1]); d=np.load('geo.npz'); U,C,F=d['U'],d['C'],d['F']; dens=np.load('out/vis.npz')['dens']; n=len(dens)
vc=np.zeros(len(U),int); vc[F.ravel()]=np.repeat(C,3); lo=np.full((n,2),9e9);hi=np.full((n,2),-9e9); np.minimum.at(lo,vc,U);np.maximum.at(hi,vc,U); sz=np.maximum(hi-lo,1e-5); seen=np.where(dens>0)[0]
mats=[str(x) for x in d['mats']]; pm=np.zeros(n,int); pm[C]=d['M']; w=np.ones(n)
for m,k in dict(floor=.62,ceil=.3,wall=.62,lamp=.1,lampbox=.3,black_steel=.35,galv=.6,cable=.75,cable_blue=.75,cable_red=.75,hose_green=.8,hose_red=.8,dark=.6,pipe_red=.7,pipe_black=.8,copper=1.1,label_blue=1.5).items():
    if m in mats: w[pm==mats.index(m)]=k
def place(k):
    q=sz[seen]*(dens[seen]*w[seen]*k)[:,None]; q=np.ceil(np.clip(q,1.5,S-6)).astype(int)+4; r=q[:,1]>q[:,0]; q[r]=q[r][:,::-1]; o=np.lexsort((-q[:,0],-q[:,1])); pos=np.zeros_like(q); shelves=[];y=0
    for i in o:
        W,H=q[i]
        for s in shelves:
            if s[1]+W<=S and H<=s[2]: pos[i]=(s[1],s[0]); s[1]+=W; break
        else:
            if y+H>S: return None
            shelves.append([y,W,H]); pos[i]=(0,y); y+=H
        if len(shelves)>60: shelves=[s for s in shelves if S-s[1]>8]
    return pos,q,r
a,b=.05,4.
for _ in range(12):
    m=(a*b)**.5; a,b=(m,b) if place(m) else (a,m)
pos,q,r=place(a); out=np.full((len(U),2),-1.,'f4'); idx=np.full(n,-1); idx[seen]=np.arange(len(seen)); v=np.where(idx[vc]>=0)[0]; i=idx[vc[v]]; u=(U[v]-lo[vc[v]])/sz[vc[v]]; u=np.where(r[i][:,None],u[:,::-1],u); out[v]=(pos[i]+2+u*(q[i]-4))/S
keep=dens[C]>0; np.savez('out/atlas.npz',uv=out,keep=keep); print('texels a screen pixel',round(a,2),'triangles kept',keep.sum(),'filled',round((q[:,0]*q[:,1]).sum()/S/S,2))
