"""kit.py: shapes as patches (numpy only). Every patch has its own piece of the texture (metres), so nothing overlaps and seams
lie where the thing itself has an edge. Blender axes: X along the beam, Y into the aisle (minus the site's Z), Z up, metres."""
import numpy as np
RNG=np.random.default_rng(7)
I=np.eye(4)
def tr(x=0,y=0,z=0): m=np.eye(4); m[:3,3]=(x,y,z); return m
def rot(ax,deg):
    a=np.radians(deg); c,s=np.cos(a),np.sin(a); m=np.eye(4); i,j={'x':(1,2),'y':(2,0),'z':(0,1)}[ax]; m[i,i]=c;m[j,j]=c;m[i,j]=-s;m[j,i]=s; return m
def frame(o,x,up=(0,0,1)):
    x=np.asarray(x,float);x/=np.linalg.norm(x);up=np.asarray(up,float)
    if abs(x@up/np.linalg.norm(up))>.98: up=np.array([0,1.,0]) if abs(x[1])<.9 else np.array([1.,0,0])
    y=np.cross(up,x);y/=np.linalg.norm(y);z=np.cross(x,y); m=np.eye(4);m[:3,0]=x;m[:3,1]=y;m[:3,2]=z;m[:3,3]=o; return m
UPX=lambda x,y,z:frame((x,y,z),(0,0,1))      # local X points up
OUTX=lambda x,y,z:frame((x,y,z),(0,1,0))     # local X points into the aisle
class Build:
    def __init__(s): s.p=[]; s.part=0; s.names=['none']; s.group=''
    def name(s,n): s.names.append(n); s.part=len(s.names)-1; return s
    def put(s,P,N,F,UV,mat,T=I):
        P=np.asarray(P,float)@T[:3,:3].T+T[:3,3]; N=np.asarray(N,float)@T[:3,:3].T; N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9)
        F=np.asarray(F,'i4'); F=F[:,[0,2,1]] if np.linalg.det(T[:3,:3])<0 else F
        s.p.append(dict(P=P.astype('f4'),N=N.astype('f4'),F=np.asarray(F,'i4'),UV=np.asarray(UV,'f4'),mat=mat,part=s.part,rnd=float(RNG.random())))
    def grid(s,P,N,u,v,mat,T=I,flip=False):
        n,m=P.shape[:2]; i=np.arange(n*m).reshape(n,m); a,b,c,d=i[:-1,:-1].ravel(),i[1:,:-1].ravel(),i[1:,1:].ravel(),i[:-1,1:].ravel()
        q=np.r_[np.c_[a,b,c],np.c_[a,c,d]]; Q=P.reshape(-1,3); A=np.cross(Q[q[:,1]]-Q[q[:,0]],Q[q[:,2]]-Q[q[:,0]]); ok=np.linalg.norm(A,axis=1)>1e-12; q,A=q[ok],A[ok]
        if len(q)==0: return
        w=np.einsum('ij,ij->i',A,N.reshape(-1,3)[q].sum(1)); q[w<0]=q[w<0][:,[0,2,1]]
        U,V=np.meshgrid(u,v,indexing='ij'); s.put(Q,N.reshape(-1,3),q,np.c_[U.ravel(),V.ravel()],mat,T)
    # corners [(x,r,c)] of a profile, outward is on the left hand when walking; turned round local X
    def rev(s,cs,mat,T=I,seg=48,a0=0,a1=360,c=.0008,closed=False,split=True):
        X,R,NX,NR=profile(cs,c,closed); L=np.r_[0,np.cumsum(np.hypot(np.diff(X),np.diff(R)))]; a=np.radians(np.linspace(a0,a1,seg+1)); 
        # flat faces and shells get their own piece of texture
        cuts=[0]
        if split:
            for k in range(1,len(X)-1):
                if L[k]-L[cuts[-1]]>.004 and L[-1]-L[k]>.004 and abs(NX[k]*NX[k-1]+NR[k]*NR[k-1])<.8: cuts.append(k)
        cuts.append(len(X)-1)
        for i,j in zip(cuts,cuts[1:]):
            x,r,nx,nr=X[i:j+1],R[i:j+1],NX[i:j+1],NR[i:j+1]
            P=np.stack([np.outer(np.ones_like(a),x),np.outer(np.cos(a),r),np.outer(np.sin(a),r)],-1); N=np.stack([np.outer(np.ones_like(a),nx),np.outer(np.cos(a),nr),np.outer(np.sin(a),nr)],-1)
            s.grid(P,N,(a-a[0])*max(r.max(),1e-4),L[i:j+1]-L[i],mat,T)
    def disc(s,x,r,mat,T=I,seg=32,c=.0008): s.rev([(x,r),(x,0)],mat,T,seg,c=0)
    def rod(s,x0,x1,r,mat,T=I,seg=24,c=.001,caps=(1,1)):
        cs=([(x0,0)] if caps[0] else [])+[(x0,r),(x1,r)]+([(x1,0)] if caps[1] else []); s.rev(cs,mat,T,seg,c=min(c,r*.4))
    def ring(s,x0,x1,ri,ro,mat,T=I,seg=48,c=.0008,bore=True):
        cs=[(x0,ri),(x0,ro),(x1,ro),(x1,ri)]; s.rev(cs+([(x0,ri)] if bore else []),mat,T,seg,c=c)
    def box(s,cx,cy,cz,w,d,h,mat,T=I,c=.0015,skip=''):
        H=np.array([w,d,h])/2; c=min(c,H.min()*.6); M=T@tr(cx,cy,cz)
        for ax in range(3):
            i,j=[(1,2),(2,0),(0,1)][ax]
            for sg in (-1,1):
                k='xyz'[ax]+('+' if sg>0 else '-')
                if k in skip.split(): continue
                t=1-.29
                a=np.array([-H[i]+c*.29,-H[i]+c,H[i]-c,H[i]-c*.29]); b=np.array([-H[j]+c*.29,-H[j]+c,H[j]-c,H[j]-c*.29]); P=np.zeros((4,4,3));N=np.zeros((4,4,3))
                P[...,i]=a[:,None];P[...,j]=b[None];P[...,ax]=sg*H[ax];N[...,ax]=sg
                e=np.array([-1,0,0,1.]); P[...,ax]-=sg*c*.29*np.maximum(abs(e)[:,None],abs(e)[None]); N[...,i]+=e[:,None]*1.0;N[...,j]+=e[None]*1.0
                s.grid(P,N,a-a[0],b-b[0],mat,M)
    # closed outline [(y,z,c)] (counter-clockwise seen from +X) pushed along local X
    def extr(s,out,x0,x1,mat,T=I,c=.0008,caps=(1,1),capmat=None,side=None,cc=.0006):
        Y,Z,NY,NZ=loop(out,c); L=np.r_[0,np.cumsum(np.hypot(np.diff(Y),np.diff(Z)))]; x=np.array([x0,x1])
        cuts=[0]
        for k in range(1,len(Y)-1):
            if L[k]-L[cuts[-1]]>.006 and L[-1]-L[k]>.006 and NY[k]*NY[k-1]+NZ[k]*NZ[k-1]<.8 and L[k]-L[k-1]<.004: cuts.append(k)
        cuts.append(len(Y)-1)
        for i,j in zip(cuts,cuts[1:]):
            y,z,ny,nz=(q[i:j+1] for q in (Y,Z,NY,NZ)); P=np.zeros((len(y),2,3));N=np.zeros_like(P); P[...,0]=x;P[...,1]=y[:,None];P[...,2]=z[:,None];N[...,1]=ny[:,None];N[...,2]=nz[:,None]
            s.grid(P,N,L[i:j+1]-L[i],x-x[0],mat,T)
        p=np.c_[Y,Z][:-1]; keep=np.r_[True,np.hypot(*np.diff(p,axis=0).T)>1e-7]; p=p[keep]; f=ears(p)
        for k,(xx,n) in enumerate(((x0,-1),(x1,1))):
            if caps[k]: s.put(np.c_[np.full(len(p),xx),p],np.tile([n,0,0],(len(p),1)),f if n>0 else f[:,[0,2,1]],p-p.min(0),capmat or mat,T)
    def tube(s,pts,r,mat,seg=12,step=.02,T=I,caps=False,wave=None,smooth=True):
        p=np.asarray(pts,float)
        if smooth and len(p)>2: p=catmull(p,step)
        d=np.gradient(p,axis=0); d/=np.linalg.norm(d,axis=1,keepdims=True); L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]
        if wave:
            amp,per=wave; n=max(4,int(L[-1]/per)*4); l=np.linspace(0,L[-1],n+1); p=np.stack([np.interp(l,L,p[:,k]) for k in range(3)],-1); d=np.gradient(p,axis=0); d/=np.linalg.norm(d,axis=1,keepdims=True); L=l; ph=2*np.pi*l/per; rr=r+amp*np.sin(ph); sl=amp*2*np.pi/per*np.cos(ph)
        else: rr=np.full(len(p),r); sl=np.zeros(len(p))
        n=np.cross(d[0],[0,0,1.]); n=n if np.linalg.norm(n)>.1 else np.cross(d[0],[0,1.,0]); n/=np.linalg.norm(n); a=np.linspace(0,2*np.pi,seg+1); P=np.zeros((seg+1,len(p),3));N=np.zeros_like(P)
        for k in range(len(p)):
            n=n-d[k]*(n@d[k]); n/=np.linalg.norm(n); b=np.cross(d[k],n); e=np.cos(a)[:,None]*n+np.sin(a)[:,None]*b; P[:,k]=p[k]+rr[k]*e; N[:,k]=e-sl[k]*d[k]
        s.grid(P,N,a*r,L,mat,T)
        if caps:
            for k,sg in ((0,-1),(-1,1)): s.disc(0,r,mat,frame(p[k],d[k]*sg),seg)
    def plate(s,out,t,mat,T=I,c=.0012,**k): s.extr(out,-t/2,t/2,mat,T,c,**k)
    # ---- hardware
    def hexbolt(s,T,d,h=None,mat='zinc',washer=True,seg=16):
        r=d*.92; h=h or d*.65; x=0
        if washer: s.rev([(0,r*1.25),(d*.16,r*1.25),(d*.16,0)],mat,T,seg,c=d*.03); x=d*.16
        a=np.radians(np.arange(6)*60+RNG.random()*60); s.extr([(r*np.cos(q),r*np.sin(q)) for q in a],x,x+h,mat,T,c=d*.05,caps=(0,1))
    def socket(s,T,d,mat='black_oxide',seg=16):
        r=d*.75; s.rev([(0,r),(d,r),(d,r*.55),(d*.45,r*.55),(d*.45,0)],mat,T,seg,c=d*.07)
    def nut(s,T,d,mat='steel'): s.hexbolt(T,d,d*.8,mat,False); s.rod(0,d*1.5,d*.5,mat,T,10)
    def stud(s,T,x0,x1,d,mat='zinc'): s.rod(x0,x1,d/2,mat,T,12)
    def cf(s,T,od,ri,t=.0175,pair=True,nb=None,mat='steel',seg=64,blank=False,skipb=False):
        """a pair of knife-edge flanges with its ring of bolts, joint at local x = 0"""
        ro=od/2; nb=nb or max(6,int(round(od*np.pi/.0235/2))*2); rb=ro-.0085
        for sg in ((-1,1) if pair else (1,)):
            q=T if sg>0 else T@rot('z',180); x0=.0009
            cs=[(x0,ri),(x0,ro),(t,ro)]
            cs+=[(t,ri)] if not blank else [(t,ro*.62),(t-.002,ro*.6),(t-.002,0)]
            s.rev(cs,mat,q,seg,c=.0011)
        s.rev([(-.0012,ro-.004),(.0012,ro-.004)],'gasket',T,seg,c=0)
        if skipb: return
        a0=RNG.random()*20
        for k in range(nb):
            M=T@rot('x',a0+360*k/nb)@tr(0,rb,0); s.hexbolt(M@tr(t),.0072,.005,'bolt',True,12); s.nut(M@rot('z',180)@tr(t),.0068,'bolt') if pair else None
    def viewport(s,T,od=.133):
        s.cf(T,od,.041,.0175); r=od/2
        s.rev([(.0175,.0475),(.0195,.0475),(.0195,.044),(.006,.041),(-.012,.040)],'steel',T,64,c=.0006); s.disc(.0085,.0415,'glass',T,48)
        s.disc(-.034,.0400,'bore',T,48); s.rev([(-.024,0),(-.024,.026),(-.022,.027),(-.021,.0)],'steel',T@tr(0,.004,.002)@rot('y',24)@rot('z',14),40,c=.0004); s.rod(-.03,.036,.0028,'steel',T@frame((-.022,.0,.006),(0,.25,1)),10) ; s.rev([(-.012,.040),(-.036,.040)],'bore',T,48,c=0)
    def cap(s,x,y,z,w,d,h,T=I): s.box(x,y,z,w,d,h,'rubber',T,c=.003)
def corner_fillet(p0,p,p1,c):
    a=p0-p;b=p1-p;la,lb=np.linalg.norm(a),np.linalg.norm(b); c=min(c,la*.45,lb*.45); return p+a/max(la,1e-9)*c,p+b/max(lb,1e-9)*c
def nrm(d): d=np.asarray(d,float); d=d/max(np.linalg.norm(d),1e-12); return np.array([-d[1],d[0]])
def profile(cs,c,closed):
    p=[np.array(q[:2],float) for q in cs]; cc=[q[2] if len(q)>2 else c for q in cs]; pts=[];ns=[]
    for i,q in enumerate(p):
        if i in (0,len(p)-1): n=nrm(p[1]-p[0]) if i==0 else nrm(p[-1]-p[-2]); pts.append(q);ns.append(n); continue
        n0,n1=nrm(q-p[i-1]),nrm(p[i+1]-q)
        if cc[i]<=0: pts+=[q,q];ns+=[n0,n1]; continue
        a,b=corner_fillet(p[i-1],q,p[i+1],cc[i]); pts+=[a,b];ns+=[n0,n1]
    pts,ns=np.array(pts),np.array(ns); return pts[:,0],pts[:,1],ns[:,0],ns[:,1]
def loop(out,c):
    p=[np.array(q[:2],float) for q in out]; ar=sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(p,p[1:]+p[:1])); cc=[q[2] if len(q)>2 else c for q in out]
    if ar<0: p=p[::-1];cc=cc[::-1]
    pts=[];ns=[]; n=len(p); w=lambda d:-nrm(d)
    for i,q in enumerate(p):
        n0,n1=w(q-p[i-1]),w(p[(i+1)%n]-q)
        if cc[i]<=0: pts+=[q,q];ns+=[n0,n1]; continue
        a,b=corner_fillet(p[i-1],q,p[(i+1)%n],cc[i]); pts+=[a,b];ns+=[n0,n1]
    pts.append(pts[0]);ns.append(ns[0]); pts,ns=np.array(pts),np.array(ns); return pts[:,0],pts[:,1],ns[:,0],ns[:,1]
def ears(p):
    n=len(p); idx=list(range(n)); f=[]; cr=lambda a,b,c:(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]); guard=0
    while len(idx)>3 and guard<4*n*n:
        done=False
        for k in range(len(idx)):
            a,b,c=idx[k-1],idx[k],idx[(k+1)%len(idx)]; q=cr(p[a],p[b],p[c])
            if q<=1e-14: 
                if abs(q)<=1e-14: idx.pop(k); done=True; break
                continue
            t=np.array([p[i] for i in idx if i not in (a,b,c)])
            if len(t):
                e=lambda u,v:(v[0]-u[0])*(t[:,1]-u[1])-(v[1]-u[1])*(t[:,0]-u[0])
                if np.any((e(p[a],p[b])>1e-12)&(e(p[b],p[c])>1e-12)&(e(p[c],p[a])>1e-12)): continue
            f.append((a,b,c)); idx.pop(k); done=True; break
        guard+=1
        if not done: break
    if len(idx)==3: f.append(tuple(idx))
    return np.array(f,'i4').reshape(-1,3)
def catmull(p,step):
    q=np.r_[[2*p[0]-p[1]],p,[2*p[-1]-p[-2]]]; o=[]
    for i in range(1,len(q)-2):
        a,b,c,d=q[i-1:i+3]; n=max(3,int(np.linalg.norm(c-b)/step)); t=np.linspace(0,1,n,endpoint=False)[:,None]; o.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t**2+(3*b-a-3*c+d)*t**3))
    return np.r_[np.concatenate(o),[p[-1]]]
