# vis.py: which patch is seen from the places the visitor may look from, and how large -> vis.npz (px a metre at 1500 px focal length)
import numpy as np,time,math
from mathutils import Vector
from mathutils.bvhtree import BVHTree
t=time.time(); d=np.load('geo.npz'); V,F,C,M,N=d['V'],d['F'],d['C'],d['M'],d['N']; mats=[str(x) for x in d['mats']]
clear=np.isin(M,[mats.index(m) for m in ('glass','acryl') if m in mats]); solid=np.where(~clear)[0]
bv=BVHTree.FromPolygons(V.tolist(),F[solid].tolist(),all_triangles=True)
T=np.array([1.95,0,-.12]); H=np.array([3.502,1.479,.329]); r=H-T; D=np.linalg.norm(r); PV=H+2.05*np.array([math.cos(-.113)*math.cos(-2.281),math.cos(-.113)*math.sin(-2.281),math.sin(-.113)])
def orbit(a,e,k):
    y,p=-2.281+math.radians(a),-.113+math.radians(e); F=np.array([math.cos(p)*math.cos(y),math.cos(p)*math.sin(y),math.sin(p)]); return PV-F*2.05*k,y,p
az0=math.atan2(r[1],r[0]); el0=math.asin(r[2]/D)
cams=[(H,-2.281,-.113)]
for da in (-30,-15,0,15,30):
    for de in (-5,9): cams.append(orbit(da,-de,1.0))
cams+=[orbit(0,0,1.12),orbit(-20,0,.55),orbit(20,0,.55),orbit(0,-6,.6)]
def basis(y,p): F=np.array([math.cos(p)*math.cos(y),math.cos(p)*math.sin(y),math.sin(p)]);R=np.cross(F,[0,0,1]);R/=np.linalg.norm(R);return F,R,np.cross(R,F)
cams=[(c,*basis(y,p)) for c,y,p in cams]
n=C.max()+1; order=np.argsort(C,kind='stable'); st=np.searchsorted(C[order],np.arange(n+1)); g=np.random.default_rng(1); dens=np.zeros(n,'f4')
cen=V[F].mean(1); fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); ar=np.linalg.norm(fn,axis=1); fn/=np.maximum(ar[:,None],1e-12)
for k in range(n):
    f=order[st[k]:st[k+1]]; m=min(14,max(4,len(f))) if ar[f].sum()<.06 else 70 ; p=ar[f]/ar[f].sum(); pick=g.choice(f,m,p=p); u=g.random((m,2)); u[u.sum(1)>1]=1-u[u.sum(1)>1]; a=V[F[pick]]; P=a[:,0]+(a[:,1]-a[:,0])*u[:,:1]+(a[:,2]-a[:,0])*u[:,1:]; best=0.
    for c,Fw,Rt,Up in cams:
        w=c-P; z=-(w@Fw); ins=(z>.05)&(abs(w@Rt)<.80*z)&(-(w@Up)<.42*z)&(-(w@Up)>-.78*z); L=np.linalg.norm(w,axis=1); cs=np.einsum('ij,ij->i',w,fn[pick])/L
        for i in np.where((cs>.02)&ins)[0]:
            v=1500/L[i]*min(1,.35+cs[i]) 
            if v<=best: continue
            o=P[i]+fn[pick[i]]*4e-4; hit=bv.ray_cast(Vector(o),Vector(w[i]/L[i]),L[i]-.002)
            if hit[0] is None: best=v
    dens[k]=max(best,90.) if mats[M[f[0]]] in ('floor','wall','ceil') else best
np.savez('out/vis.npz',dens=dens); print('SHOT vis',(dens>0).sum(),'of',n,'patches seen',round(time.time()-t),'s',flush=True)
