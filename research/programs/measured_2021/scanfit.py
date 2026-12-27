"""scanfit.py ROOT TAGS...: the unknowns of 15 April 2021 together, from the scan with two solenoids; ranges, not one best value.
1. a quick copy of the tracker (Gaussian process) for height, divergence and slope at the slits over eight unknowns, judged on runs it never saw
2. ranges by an ensemble sampler, with the misfit that remains as an unknown of its own"""
import sys, json, numpy as np
from scipy.linalg import cho_factor, cho_solve, solve_triangular
from scipy.optimize import minimize
R=sys.argv[1]; sys.path.insert(0,R+'/box'); import safeload as s
K8=['spot','pulse','gun','phase','wf','charge','bf','m']
def x8(r): return [np.log(2*float(r['laser_sigma_mm'])),float(r['laser_length_ps']),60*(float(r['Gun_P_actual'])/.5625)**.5,float(r['Gun_phid']),float(r['work_function_eV']),float(r['charge_pC'])/1e3,float(r['SolBF_current']),float(r['SolM_current'])]
LO=np.array([np.log(2.),.3,52,-25,3.2,4.0,270,100]); HI=np.array([np.log(8.),10,70,10,4.5,7.0,655,338])
def table(tags):
    X=[];Y=[];S=[]
    for t in tags:
        for l in open(f'{R}/sim/{t}.all'):
            r=json.loads(l); a=r.get('YAG5'); 
            if not a or not np.isfinite([a['height'],a['div'],a['rms']]).all() or a['height']<=0: continue
            X.append(x8(r)); Y.append([np.log(a['height']),np.log(a['div']*1e3),a.get('slope',np.nan)*1e3]); S.append(a['share']*(1 if a['share']>.5001 or 'slope' in a else 2))
    return (np.array(X)-LO)/(HI-LO),np.array(Y),np.array(S)
class GP:                                       # squared exponential with a length for each unknown, a linear part, noise
    def __init__(o,X,y,p=None,it=60):
        o.X,o.m,o.d=X,y.mean(),y.std(); o.y=(y-o.m)/o.d; n,k=X.shape
        def f(p,grad=True):
            L=np.exp(p[:k]); a,c,g=np.exp(p[k:k+3]); Z=X/L; q=(Z**2).sum(1); D=np.maximum(q[:,None]+q[None]-2*Z@Z.T,0); E=a*np.exp(-D/2); C=E+c*(X-.5)@(X-.5).T+c; C[np.diag_indices(n)]+=g+1e-6
            try: F=cho_factor(C,lower=True)
            except Exception: return 1e10,np.zeros(k+3)
            al=cho_solve(F,o.y); v=.5*o.y@al+np.log(np.diag(F[0])).sum(); W=cho_solve(F,np.eye(n))-np.outer(al,al); WE=W*E; G=np.zeros(k+3)
            r=WE.sum(1)
            for i in range(k): z=Z[:,i]; G[i]=.5*(2*(r@z**2)-2*z@WE@z)
            G[k]=.5*WE.sum(); G[k+1]=.5*(W*(C-E-(g+1e-6)*np.eye(n))).sum(); G[k+2]=.5*g*np.trace(W)
            o.F,o.al=F,al; return v+.02*(p@p),G+.04*p
        p=np.r_[np.zeros(k),0,-1,-4] if p is None else p; o.p=minimize(f,p,jac=True,method='L-BFGS-B',options=dict(maxiter=it),bounds=[(-3,3)]*k+[(-4,5),(-6,3),(-12,0)]).x if it else p; f(o.p); o.k=k
    def __call__(o,Q,var=False):
        k=o.k; L=np.exp(o.p[:k]); a,c,g=np.exp(o.p[k:k+3]); A=Q/L; B=o.X/L; E=a*np.exp(-np.maximum((A**2).sum(1)[:,None]+(B**2).sum(1)[None]-2*A@B.T,0)/2)+c*(Q-.5)@(o.X-.5).T+c
        m=o.m+o.d*(E@o.al)
        if not var: return m
        V=solve_triangular(o.F[0],E.T,lower=True); return m,o.d*np.sqrt(np.maximum(a+c*((Q-.5)**2).sum(1)+c-(V**2).sum(0),1e-9))
def scan(f='2d_scan'):
    d=s.pkl(f'{R}/cpbe/{f}.pkl'); d['F']=d.FocusingSolenoid.round(3); d['M']=d.MatchingSolenoid.round(3); o=[]
    for (a,b),q in d[d.EMIT.notna()].groupby(['F','M']):
        if len(q)>=4: o.append([a,b,np.log(q.IXXI**.5*1e3).mean(),np.log(q.IXPXPI**.5*1e6).mean(),(q.IXXPI/q.IXXI).mean()*1e3,-q.ICT1.mean()*1e9])
    return np.array(o)
def sample(lnp,P0,steps,seed=1,burn=.5):          # Goodman and Weare's stretch move
    g=np.random.default_rng(seed); n,k=P0.shape; P=P0.copy(); L=lnp(P); out=[]
    for i in range(steps):
        for h in (0,1):
            I=np.arange(h,n,2); J=g.integers(0,n//2,len(I))*2+1-h; z=(1+g.random(len(I)))**2/2; Q=P[J]+z[:,None]*(P[I]-P[J]); l=lnp(Q); ok=np.log(g.random(len(I)))<(k-1)*np.log(z)+l-L[I]; P[I[ok]]=Q[ok]; L[I[ok]]=l[ok]
        if i>=burn*steps and i%10==0: out.append(np.c_[P,L])
    return np.array(out)
