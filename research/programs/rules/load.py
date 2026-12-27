"""Fresh runs as arrays: scans(name) -> list of (base, I, {screen: rows}); row = particles,charge,mx,my,sx,sy,ex,ey,length,K,dK,alx,aly,bx,by"""
import json, numpy as np
from scipy.interpolate import CubicSpline
SC=("YAG1","YAG2","YAG3","YAG4","YAG5","YAG7")
def scans(n,m=None):
    B=json.load(open(f"data/{n}.json")); R={}
    for l in open(f"data/{m or n}.out"):
        try: r=json.loads(l)
        except ValueError: continue
        R[r["i"]]=r
    k=24; out=[]
    for j,b in enumerate(B):
        if not all(j*k+i in R for i in range(k)): continue
        at=[R[j*k+i]["at"] for i in range(k)]
        out.append((b,np.array(b["I"]),{s:np.array([[np.nan if v is None else v for v in a[s]] for a in at],float) for s in SC}))
    return out
def size(a): return np.sqrt(a[:,4]*a[:,5])
def emit(a): return np.sqrt(a[:,6]*a[:,7])
def least(I,v):
    """place and value of the smallest v (spline), nan at the ends of the scan"""
    if not np.isfinite(v).all(): return np.nan,np.nan
    i=int(np.argmin(v))
    if i in(0,len(v)-1): return np.nan,np.nan
    x=np.linspace(I[i-1],I[i+1],401); y=np.exp(CubicSpline(I,np.log(v))(x)); j=y.argmin(); return x[j],y[j]
