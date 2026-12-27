"""fit21.py ROOT TABLE OUT [height|both|all]: the unknowns of 15 April 2021 together, on the 51 settings of the solenoid scan.
x: spot (log), pulse, gun, phase, work function, charge, A a unit (focusing), A a unit (matching), the light's cut; then the misfit that stays, one for each quantity"""
import sys, os, json, time, numpy as np
R,T,O=sys.argv[1:4]; U=sys.argv[4] if len(sys.argv)>4 else 'all'; EX=U=='extra'; sys.argv=['',R]; sys.path.insert(0,R+'/box'); import scanfit as f
A=np.load(T)['A']; use={'height':[0],'both':[0,1],'all':[0,1,2],'extra':[0,1,2]}[U]
lo=np.r_[f.LO,.03]; hi=np.r_[f.HI,.25]; X=(A[:,:9]-lo)/(hi-lo); Y=A[:,9:12]; k=(Y[:,0]<np.log(11))&(Y[:,0]>np.log(1.3))&(abs(Y[:,2]-.05)<.15); X,Y=X[k],Y[k]
g=np.random.default_rng(3); n=len(X); te=np.zeros(n,bool); te[g.choice(n//2,n//20,replace=False)*2]=1; te|=np.r_[False,te[:-1]]; G=[]; em=[]
c=g.permutation(np.flatnonzero(~te)); tr=np.sort(c[:2000])
for j in range(3):
    s=c[:700]; a=f.GP(X[s],Y[s,j],it=80); b=f.GP(X[tr],Y[tr,j],p=a.p,it=10); m,v=b(X[te],True); e=m-Y[te,j]; em.append([float(np.median(abs(e))),float(e.std()),float(Y[te,j].std())]); G.append(b); print('quick copy',['height','divergence','slope'][j],'n',len(tr),'median and rms error on runs never seen',np.round(em[-1],4),'lengths',np.round(np.exp(b.p[:9]),2),flush=True)
D=f.scan(); L=2.84; H=D[:,2]; V=D[:,3]+np.log(2)-np.log(1e3); S=(2*(1+L*D[:,4]/1e3)-1)/L; Z=np.c_[H,V,S]; q=D[:,5]/D[:,5].mean()
print('measured, times the factor 2: height mm',np.exp(H).min().round(2),np.exp(H).max().round(2),'divergence mrad',np.exp(V).min().round(4),np.exp(V).max().round(4),'slope 1/m',S.min().round(3),S.max().round(3))
S*=1.; ZL=np.array([np.log(2.),.3,52,-25,3.2,4.0,45.,60.,.03,0.]); ZH=np.array([np.log(8.),10,70,10,4.5,7.0,72.,135.,.25,60.]); K=10
def inputs(P,F,M,q):
    W=len(P); x=ZL+P[:,:K]*(ZH-ZL); m=len(F); a=np.repeat(x[:,None,:9],m,1); a[:,:,5]*=q; a[:,:,6]=x[:,6:7]*F; a[:,:,7]=x[:,7:8]*M; return ((a-lo)/(hi-lo)).reshape(W*m,9)
BG=42/.511
def three(p,a,js=(0,1,2)):                     # the quick copies; 'extra' adds an emittance of its own [mm mrad] in quadrature
    m={j:G[j](a).reshape(len(p),-1) for j in js}
    if EX and 1 in m: m[1]=.5*np.log(np.exp(2*m[1])+(p[:,9:10]*60./(np.exp(m[0])*BG))**2)
    return m
SC=np.array([1.,1.,.1])                        # the misfit's unit: 100 % for height and divergence, 0.1 per m for the slope
def lnp(P):
    ok=((P[:,:K]>0)&(P[:,:K]<1)).all(1)&((P[:,K:]>np.log(.01))&(P[:,K:]<np.log(1.))).all(1); r=np.full(len(P),-np.inf)
    if not ok.any(): return r
    p=P[ok]; a=inputs(p,D[:,0],D[:,1],q); l=np.zeros(len(p)); out=(np.maximum(a-1,0)+np.maximum(-a,0)).reshape(len(p),len(D),9)[:,:,5:8].sum((1,2)); l-=200*out
    M=three(p,a,use)
    for i,j in enumerate(use):
        m=M[j]; s=np.exp(p[:,K+i:K+1+i])*SC[j]; l+=(-.5*((m-Z[:,j])/s)**2-np.log(s)).sum(1)
    l-=.5*(((ZL[5]+p[:,5]*(ZH[5]-ZL[5]))-5.13)/.35)**2          # the charge meter, given 7 %
    r[ok]=l; return r
def go(seed,steps,W=80):
    g=np.random.default_rng(seed); P=g.random((4000,K)); P=np.c_[P,np.full((4000,len(use)),np.log(.2))]; l=np.concatenate([lnp(P[i:i+200]) for i in range(0,4000,200)]); P=P[np.argsort(-l)[:W]]; P[:,K:]+=g.normal(0,.2,(W,len(use))); return f.sample(lnp,P,steps,seed)
names=['spot radius mm','flash ps','gun MV/m','gun phase deg','work function eV','charge nC','focusing A a unit','matching A a unit','cut of the light','emittance added mm mrad']
C=[go(s,int(os.environ.get('AWASTEPS',2500))) for s in (1,2)]; E=[]
for c in C: c=c.reshape(-1,c.shape[-1]); E.append(c)
a=np.concatenate(E); x=ZL+a[:,:K]*(ZH-ZL); x[:,0]=np.exp(x[:,0]); xs=[ZL+e[:,:K]*(ZH-ZL) for e in E]; res={}
print('---',U)
for i,nm in enumerate(names):
    p=np.percentile(x[:,i],[5,16,50,84,95]); u=a[:,i]; w=float((np.percentile(u,84)-np.percentile(u,16))/.68); edge=[float((u<.05).mean()/.05),float((u>.95).mean()/.05)]; d=float((E[0][:,i].mean()-E[1][:,i].mean())/u.std()); res[nm]=dict(p=p.tolist(),width=w,edge=edge); print(f'{nm:20s}',np.round(p,3),'width against not knowing %.2f'%w,'pressed to the edges %.1f %.1f'%tuple(edge),'two chains apart by %.2f sigma'%d)
R2=np.corrcoef(a[:,:K].T); print('hide each other:',[(names[i],names[j],round(R2[i,j],2)) for i in range(K) for j in range(i) if abs(R2[i,j])>.45])
pr=a[np.argmax(a[:,-1])][None]; dr=a[g.choice(len(a),150)]; q0=inputs(dr,D[:,0],D[:,1],q); W={}; MD=three(dr,q0); MB=three(pr,inputs(pr,D[:,0],D[:,1],q))
for j,nm in enumerate(('height','divergence','slope')):
    m=MD[j]; e=m-Z[:,j]; b=MB[j]; W[nm]=dict(rms=float(np.sqrt((e**2).mean())),mean=float(e.mean()),corr=float(np.corrcoef(m.mean(0),Z[:,j])[0,1]),best=float(np.sqrt(((b-Z[:,j])**2).mean()))); print(nm,'fitted' if j in use else 'NOT fitted','off, rms %.3f, on average %+.3f, correlation %.2f; best single %.3f'%tuple(W[nm][k] for k in('rms','mean','corr','best')))
np.savez(O+'.npz',a=a,x=x); json.dump(dict(use=U,unknowns=res,fit=W,copy=em,n=len(X),hide=R2.tolist(),best=(ZL+pr[0,:K]*(ZH-ZL)).tolist(),scan=[[*map(float,d)] for d in np.c_[D[:,:2],Z]],draws=[[*map(float,np.percentile(MD[j],p,axis=0))] for j in range(3) for p in (16,50,84)]),open(O+'.json','w'))
