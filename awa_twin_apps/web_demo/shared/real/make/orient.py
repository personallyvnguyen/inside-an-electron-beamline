# orient.py: do the turned surfaces look away from their solid? The outside of every pipe, drum and ring must point away from the axis
import numpy as np
d=np.load('line.npz'); V,N,F,C,M=(d[k] for k in 'VNFCM'); mats=[str(m) for m in d['mats']]; names=[str(n) for n in d['names']]
r=np.hypot(V[:,1],V[:,2]); out=(N[:,1]*V[:,1]+N[:,2]*V[:,2])/np.maximum(r,1e-6); vm=np.zeros(len(V),int); vm[F.ravel()]=np.repeat(M,3)
for m,lo,hi in (('steel',.0267,.0269),('steel',.0246,.0248),('blue',.1859,.1861),('turq',.2719,.2721),('ring',.1579,.1581),('ring',.1244,.1246),('copper',.1184,.1186)): k=(vm==mats.index(m))&(r>lo)&(r<hi)&(abs(N[:,0])<.3); print(m,lo,'points',k.sum(),'outward',round(float((out[k]>0).mean()),2))
T=V[F]; g=np.einsum('ij,ij->i',np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]),N[F].sum(1)); print('triangles turned against their normal',int((g<0).sum()))
