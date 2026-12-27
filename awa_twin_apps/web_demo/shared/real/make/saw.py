"""saw.py: takes the side towards the aisle off (a wedge round the beam's axis) and closes what is cut with real sections.
Angles from +Y (the aisle) to +Z (up). What is taken off is kept as the "lid" (lid=1), so that the machine can be closed again."""
import numpy as np
from kit import *
A0,A1=-40.,90.
class Saw(Build):
    def __init__(s): super().__init__(); s.lid=0; s.q=.72; s.fine=0
    def put(s,*a,**k):
        super().put(*a,**k); s.p[-1].update(lid=s.lid,fine=s.fine)
    def rev(s,cs,mat,T=I,seg=64,**k): super().rev(cs,mat,T,max(8,int(round(seg*s.q/4))*4),**k)
    def hexbolt(s,*a,**k):
        s.fine+=1; super().hexbolt(*a,**k); s.fine-=1
    def socket(s,*a,**k):
        s.fine+=1; super().socket(*a,**k); s.fine-=1
    def nut(s,*a,**k):
        s.fine+=1; super().nut(*a,**k); s.fine-=1
    # ---- a closed outline [(x,r)] turned round the axis, with its two sections
    def solid(s,cs,mat,cut=None,x=0,seg=72,c=.0008,a=(A0,A1)):
        ar=sum(p[0]*q[1]-q[0]*p[1] for p,q in zip(cs,[*cs[1:],cs[0]])); o=cs if ar<0 else cs[::-1]   # so that all surfaces look outwards
        s.rev([*o,o[0]],mat,tr(x),seg,c=c); s.section(cs,cut or mat,x,a)
    def section(s,cs,mat,x=0,a=(A0,A1)):
        p=np.array([q[:2] for q in cs],float); p[:,0]+=x; ar=np.sum(p[:,0]*np.roll(p[:,1],-1)-np.roll(p[:,0],-1)*p[:,1]); p=p if ar>0 else p[::-1]; f=ears(p); q=p[f]; got=abs((q[:,1,0]-q[:,0,0])*(q[:,2,1]-q[:,0,1])-(q[:,1,1]-q[:,0,1])*(q[:,2,0]-q[:,0,0])).sum(); print('SECTION not closed',mat,round(x,2),round(got/abs(ar),2)) if abs(got/abs(ar)-1)>.01 else 0; s.cuts(p,f,mat,a)
    def cuts(s,p,f,mat,a=(A0,A1)):
        """triangles f of points (x,r) on both faces of the cut"""
        for ang,sg in ((a[1],1),(a[0],-1)):
            r=np.radians(ang); P=np.c_[p[:,0],p[:,1]*np.cos(r),p[:,1]*np.sin(r)]; n=np.array([0,np.sin(r),-np.cos(r)])*sg
            t=np.cross(P[f[0][1]]-P[f[0][0]],P[f[0][2]]-P[f[0][0]])@n; g=f if t>0 else f[:,[0,2,1]]; keep=s.saw_on; s.saw_on=0; s.put(P,np.tile(n,(len(P),1)),g,p-p.min(0),mat); s.p[-1]['sec']=1; s.saw_on=keep
    saw_on=0
    def rects(s,R,mat,x=0,a=(A0,A1)):
        """many rectangles (x0,x1,r0,r1) as one piece of the section, such as a coil's turns"""
        p=[];f=[]
        for x0,x1,r0,r1 in R: k=len(p); p+=[(x+x0,r0),(x+x1,r0),(x+x1,r1),(x+x0,r1)]; f+=[(k,k+1,k+2),(k,k+2,k+3)]
        s.cuts(np.array(p),np.array(f),mat,a)
    # ---- everything put between start() and end() is parted into what stays and the lid
    def start(s): s.mark=len(s.p)
    def end(s,a=(A0,A1),zmax=9.,rmax=9.,x=None):
        r0,r1=np.radians(a); pl=[np.array([0,-np.sin(r0),np.cos(r0),0]),np.array([0,np.sin(r1),-np.cos(r1),0]),np.array([0,0,-1,zmax])]; new=[]
        for q in s.p[s.mark:]:
            if q.get('sec'): new.append(q); continue
            inn,out=part(q,pl)
            for g,l in ((out,0),(inn,1)):
                if g is not None: new.append({**q,**g,'lid':l})
        s.p[s.mark:]=new
def clip(P,N,U,F,pl):
    """triangles on the side of plane pl (n.p+d>0) and the rest; all three attributes are carried along"""
    A=np.c_[P,N,U]; d=P@pl[:3]+pl[3]; d=np.where(abs(d)<1e-7,0,d); ins=[];ous=[]; a,b,c=F.T; hi=np.maximum(np.maximum(d[a],d[b]),d[c]); lo=np.minimum(np.minimum(d[a],d[b]),d[c])
    full=(lo>=0); none=(hi<=0)&~full; mid=np.where(~full&~none)[0]; X=[A]; n=len(A); extra=[]
    for t in mid:
        i=list(F[t]); dd=d[i]; pi=[];po=[]
        for k in range(3):
            u,v=i[k],i[(k+1)%3]; du,dv=d[u],d[v]
            if du>=0: pi.append(u)
            if du<=0: po.append(u)
            if du*dv<0: w=du/(du-dv); extra.append(A[u]*(1-w)+A[v]*w); m=n+len(extra)-1; pi.append(m); po.append(m)
        for lst,o in ((pi,ins),(po,ous)):
            for k in range(1,len(lst)-1): o.append((lst[0],lst[k],lst[k+1]))
    A=np.r_[A,np.array(extra)] if extra else A; g=lambda l:np.array(l,'i4').reshape(-1,3); return A,np.r_[F[full],g(ins)],np.r_[F[none],g(ous)]
def pack1(A,F):
    if len(F)==0: return None
    u,i=np.unique(F,return_inverse=True); B=A[u].astype('f4'); n=B[:,3:6]; n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9); return dict(P=B[:,:3],N=n,UV=B[:,6:8],F=i.reshape(-1,3).astype('i4'))
def part(q,pl):
    A=np.c_[q['P'],q['N'],q['UV']].astype(float); F=q['F']; outs=[]
    for p in pl:
        A,F,o=clip(A[:,:3],A[:,3:6],A[:,6:8],F,p); outs.append(o)
        if len(F)==0: break
    return pack1(A,F),pack1(A,np.concatenate(outs) if len(outs) else np.zeros((0,3),'i4'))
