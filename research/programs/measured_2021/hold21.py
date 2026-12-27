"""hold21.py ROOT TABLE FIT KMAX OUT: the learning run of the same day (two quadrupoles more, 258 usable shots), never used in the fit.
Two numbers it needs of its own, the strength of a control unit of DQ4 and DQ5, come from every third setting; the others judge."""
import sys, json, numpy as np
R,T,F,KM,O=sys.argv[1:6]; KM=float(KM); sys.argv=['',R]; sys.path.insert(0,R+'/box'); import scanfit as f, safeload as s
B=np.load(T)['B']; lo=np.r_[f.LO,.03,-KM,-KM]; hi=np.r_[f.HI,.25,KM,KM]; X=(B[:,:11]-lo)/(hi-lo); Y=B[:,11:14]; k=(Y[:,0]<np.log(11))&(Y[:,0]>np.log(1.2))&(abs(Y[:,2])<.45); X,Y=X[k],Y[k]
g=np.random.default_rng(4); n=len(X); c=np.arange(n); te=c>=n-n//12; tr=np.flatnonzero(~te); G=[]
if len(tr)>3600: tr=g.choice(tr,3600,replace=False)
for j in range(3):
    q=g.choice(tr,min(900,len(tr)),replace=False); a=f.GP(X[q],Y[q,j],it=60); b=f.GP(X[tr],Y[tr,j],p=a.p,it=4); e=b(X[te])-Y[te,j]; G.append(b); print('quick copy with quadrupoles',j,len(tr),'median and rms error %.3f %.3f of %.3f'%(np.median(abs(e)),e.std(),Y[te,j].std()),flush=True)
d=s.pkl(f'{R}/cpbe/bayes_exp.pkl'); d=d.sort_values('time'); L=2.84; S=[]
for i,q in d[d.EMIT.notna()].groupby('state_idx'):
    r=q.iloc[0]; S.append([r.FocusingSolenoid,r.MatchingSolenoid,r.DQ4,r.DQ5,np.log(q.IXXI**.5*1e3).mean(),np.log(q.IXPXPI**.5*2e3).mean(),(2*(1+L*(q.IXXPI/q.IXXI).mean())-1)/L,-q.ICT1.mean()*1e9,len(q)])
S=np.array(S); print(len(S),'settings',int(S[:,8].sum()),'shots'); cal=np.arange(len(S))%3==0; w=S[:,8]
z=np.load(F+'.npz'); x=z['x'].copy(); mq=5.13
if 'extra' not in F: x[:,9]=0
def pred(x,g4,g5):                              # x: draws; g4, g5: 1/m2 a control unit, one for each draw
    W=len(x); m=len(S); a=np.repeat(x[:,None,:9],m,1); a[:,:,5]*=S[:,7]/mq; a[:,:,6]=x[:,6:7]*S[:,0]; a[:,:,7]=x[:,7:8]*S[:,1]; a=np.concatenate([a,g4[:,None,None]*S[None,:,2:3],g5[:,None,None]*S[None,:,3:4]],2); u=((a-lo)/(hi-lo)).reshape(W*m,11)
    v=[h(u).reshape(W,m) for h in G]; v[1]=.5*np.log(np.exp(2*v[1])+(x[:,9:10]/(np.exp(v[0])*42/.511))**2)
    return v, (np.abs(u-.5).max(1)>.51).reshape(W,m).mean()
def score(p,k,sg=(.15,.15,.05)): return sum((w[k]*((p[j][:,k]-S[k,4+j])/sg[j])**2).sum(1) for j in range(3))
gr=np.linspace(-2*KM,2*KM,33); g4,g5=[v.ravel() for v in np.meshgrid(gr,gr)]
def best(x0):                                   # for each draw its own conversions, from the calibration third
    o=[]
    for x1 in x0:
        p,_=pred(np.repeat(x1[None],len(g4),0),g4,g5); i=score(p,cal).argmin(); a,b,h=g4[i],g5[i],gr[1]-gr[0]
        for _ in range(3): h/=3; u,v=[q.ravel() for q in np.meshgrid(a+h*np.arange(-2,3),b+h*np.arange(-2,3))]; p,_=pred(np.repeat(x1[None],25,0),u,v); i=score(p,cal).argmin(); a,b=u[i],v[i]
        o.append((a,b))
    return np.array(o)
def say(t,x0,out):
    q=best(x0); p,o=pred(x0,q[:,0],q[:,1]); r={}
    print('---',t,'| conversions DQ4 %.1f (%.1f to %.1f), DQ5 %.1f (%.1f to %.1f) 1/m2 a unit | outside the runs %.2f'%(np.median(q[:,0]),q[:,0].min(),q[:,0].max(),np.median(q[:,1]),q[:,1].min(),q[:,1].max(),o))
    for j,nm in enumerate(('height','divergence','slope')):
        e=p[j]-S[:,4+j]; r[nm]=dict(cal=float(np.sqrt(np.average((e[:,cal]**2).mean(0),weights=w[cal]))),held=float(np.sqrt(np.average((e[:,~cal]**2).mean(0),weights=w[~cal]))),mean=float(np.average(e[:,~cal].mean(0),weights=w[~cal])),corr=float(np.corrcoef(p[j][:,~cal].mean(0),S[~cal,4+j])[0,1]),spread=float(S[~cal,4+j].std())); print('  ',nm,'chosen third %.3f, held back %.3f, mean %+.3f, correlation %.2f, the measurements themselves vary by %.3f'%tuple(r[nm][k] for k in('cal','held','mean','corr','spread')))
    out[t]=dict(r,g=q.tolist(),pred=[np.percentile(v,[16,50,84],axis=0).tolist() for v in p])
out=dict(rows=S.tolist(),cal=cal.tolist())
def L0(v): v=np.array(v,float); v[:,0]=np.log(v[:,0]); return v
say('guess of the page',L0([[4.5,6,61.26,-5.76,3.63,mq,67,105,.08,0]]),out); say('best of the fit',L0([x[z['a'][:,-1].argmax()]]),out); say('30 draws of the fit',L0(x[g.choice(len(x),30)]),out)
json.dump(out,open(O,'w'))
