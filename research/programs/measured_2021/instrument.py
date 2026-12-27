"""What the slits' screen of 15 April 2021 would show for a simulated beam. Written from the description of the method, not from its code.
Slits 2 mm apart, 3.559 m behind YAG4, screen 2.84 m further; true pixel 50.8 mm / 1086; smoothing 3 pixels; light under a cut is dropped;
height from the slits' places, divergence from the strips' widths, slope from their distances. Returned in TRUE units (the file's divergence is half)."""
import numpy as np
L=2840.; PX=50.8/1086; TO=3558.75; SEP=2.
def kick(p,h,Q,bins=12):                         # the bunch's own field over h mm: an ellipse with the slice's current [Q in nC for all of p]
    x,y,t=p[:,0],p[:,1],p[:,5]; s=np.argsort(t); g=np.sqrt(1+p[:,4].mean()**2)
    for c in np.array_split(s,bins):                 # as many electrons in each slice; the current from the middle of its times
        q=np.percentile(t[c],[10,90]); I=.8*Q/bins/((q[1]-q[0])/299.792458)      # nC / ns = A
        K=2*I/17045./g**3; X=x[c]-x[c].mean(); Y=y[c]-y[c].mean(); sx,sy=X.std(),Y.std(); r=np.exp(-.5*np.minimum((X/(2*sx))**2+(Y/(2*sy))**2,9)) if 0 else 1.
        p[c,2]+=h*K*X/(2*sx*(sx+sy))*r*p[c,4]; p[c,3]+=h*K*Y/(2*sy*(sx+sy))*r*p[c,4]
def quad(k,l):
    k=k*1e-6; w=np.sqrt(abs(k)); f=np.array([[np.cos(w*l),np.sin(w*l)/w],[-w*np.sin(w*l),np.cos(w*l)]]) if w else None
    d=np.array([[np.cosh(w*l),np.sinh(w*l)/w],[w*np.sinh(w*l),np.cosh(w*l)]]) if w else None
    if not w: f=d=np.array([[1,l],[0,1.]])
    return (f,d) if k>0 else (d,f)
def to_slits(p4,Q,k4=0,k5=0):                       # a beam at YAG4 [x y ux uy uz t] to the slits, through DQ4 and DQ5 [1/m2]
    p=p4.astype(float).copy(); z=0.
    for end,k in ((2135.251,0),(2303.653,k4),(2398.649,0),(2567.051,k5),(TO,0)):
        n=max(1,int(np.ceil((end-z)/200))); h=(end-z)/n; mx,my=quad(k,h)
        for _ in range(n):
            kick(p,h/2,Q); a=p[:,2]/p[:,4]; b=p[:,3]/p[:,4]; x,y=p[:,0].copy(),p[:,1].copy()
            p[:,0]=mx[0,0]*x+mx[0,1]*a; p[:,2]=(mx[1,0]*x+mx[1,1]*a)*p[:,4]; p[:,1]=my[0,0]*y+my[0,1]*b; p[:,3]=(my[1,0]*y+my[1,1]*b)*p[:,4]; kick(p,h/2,Q)
        z=end
    return p
def from5(p5):                                      # the tracker's beam at YAG5, drifted back to the slits
    p=p5.astype(float).copy(); d=5111.75-TO; p[:,0]-=d*p[:,2]/p[:,4]; p[:,1]-=d*p[:,3]/p[:,4]; return p
def measure(p,cut,off=0.,axis=1):
    y=p[:,axis].astype(float); yp=(p[:,axis+2]/p[:,4]).astype(float); y=y-y.mean()+off; yp=yp-yp.mean()
    n=np.round(y/SEP); grid=np.arange(-30,30,PX); im=np.zeros(len(grid)); W=3*PX
    for i in range(-12,13):
        m=n==i
        if m.sum()<12: continue
        c=np.polyfit(y[m],yp[m],1) if m.sum()>=30 else (0.,yp[m].mean()); r=yp[m]-np.polyval(c,y[m]); u=i*SEP+L*np.polyval(c,i*SEP)
        h=np.histogram(u+L*r,bins=np.r_[grid-PX/2,grid[-1]+PX/2])[0].astype(float); im+=h
    q=np.arange(-12,13)*PX; g=np.exp(-.5*(q/W)**2); im=np.convolve(im,g/g.sum(),'same')
    # with few macroparticles a strip is ragged: its peaks are taken from the strips themselves, the cut from the light
    im/=im.max(); lit=np.where(im>cut,im,0); e=np.flatnonzero(np.diff(np.r_[0,(lit>0).astype(int),0])); 
    S=[]
    for i in range(-12,13):
        m=n==i
        if m.sum()<12: continue
        c=np.polyfit(y[m],yp[m],1) if m.sum()>=30 else (0.,yp[m].mean()); S.append(i*SEP+L*np.polyval(c,i*SEP))
    S=np.array(S)
    if len(S)<2 or (np.diff(S)<=.5).any(): return None      # strips cross or touch
    mid=np.r_[-99,(S[1:]+S[:-1])/2,99]; a=[];b=[];s=[]
    for j in range(len(S)):
        w=(grid>mid[j])&(grid<=mid[j+1]); v=lit[w]
        if v.max(initial=0)<=0: continue
        k=v.sum(); c=(v*grid[w]).sum()/k; a.append(k); b.append(c); s.append((v*(grid[w]-c)**2).sum()/k)
    a,b,s=map(np.array,(a,b,s)); k=len(a)
    if k<3: return None
    x=(np.arange(k)-(k-1)/2)*SEP; a=a/a.sum(); x0=(a*x).sum(); b=b-(a*b).sum(); xp=(b-x)/L; H=(a*(x-x0)**2).sum()
    lap=float(np.sqrt(s.max())/np.diff(b).min())          # strips that run into each other
    return np.sqrt(H),np.sqrt((a*s).sum())/L*1e3,((a*x*xp).sum()-x0*(a*xp).sum())/H*1e3,k,lap,float(np.mean(p[:,4]))
