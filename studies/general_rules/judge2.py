"""The floor and the emittance rule, and the two-picture extrapolation: added to data/rules.json (after judge.py)"""
import contextlib,io,os
from load import *
from a11 import rd
import a11
from scipy.optimize import least_squares
O=json.load(open("data/rules.json")); rng=np.random.default_rng(3); I_=1000/np.sqrt(12)
A=[rd(f) for f in("search_best_settings.csv.gz","rftrack_source_study.csv.gz","rftrack_knob_by_knob.csv.gz","stored_grid.csv.gz","emulator_training.csv.gz","knobs_together.csv.gz","knobs_alone.csv.gz")]
s=np.vstack(A); s=s[s[:,0]>=.45]
F=[];old=[]
for g,m in(("g1","g1"),("g2","cg2"),("g3","cg3"),("g4","cg4"),("g5","cg5"),("g6","cg6"),("g7","cg7")):
    if not os.path.exists(f"data/{m}.out"): print("missing",m); continue
    for b,I,q in scans(g,m):
        for r in q["YAG4"]:
            if r[0]>.985*(1e4 if m=="g1" else 2e3) and b["charge_pC"]>=450: (old if g in("g5","g6") else F).append((b["charge_pC"]/1000,r[8],np.sqrt(r[6]*r[7])))
T=json.load(open("data/t8.json"))
for j in range(3):
    if not os.path.exists(f"data/t8{j}.out"): print("missing t8",j); continue
    for l in open(f"data/t8{j}.out"):
        r=json.loads(l); q=T[1024*j+r["i"]]["charge_pC"]/1000; a=r["at"]["YAG4"]
        if a[0]>.985*4000 and q>.45: F.append((q,a[8],np.sqrt(a[6]*a[7])))
F=np.array(F); old=np.array(old); k=lambda d:d[:,2]*d[:,1]/d[:,0]
al=np.vstack([s[:,:3],F]); d=al[rng.permutation(len(al))[:700]]; w=al[np.argsort(k(al))[:60]]; d=np.vstack([d,w]); 
O["floor"]=dict(n=len(al),stored=round(float(k(s).min()),2),least=round(float(k(al).min()),3),fresh_n=len(F),below=int((k(F)<2.4).sum()),old=round(float(k(old).min()),2),old_n=len(old),dots=[[round(float(q/L*I_),1),round(float(e),2)] for q,L,e in d if e<8 and q/L*I_<500])
O["floor"]["pct"]=[round(float(x),2) for x in np.percentile(k(F),[.1,1])]
# what half the length costs: least emittance in bins of length 0.3 ps wide, at one charge, fresh runs with laser, phase and SolM free
O["half"]={}; O["edge"]={}
for j,q0 in((1,1000),(2,3000)):
    if not os.path.exists(f"data/t8{j}.out"): continue
    a=np.array([r["at"]["YAG4"] for r in map(json.loads,open(f"data/t8{j}.out"))],float); a=a[a[:,0]>.985*4000]; L=a[:,8]; e=np.sqrt(a[:,6]*a[:,7]); P=[]
    for lo in np.arange(.6,3.6,.05):
        u=(L>=lo)&(L<lo+.3); v=(L>=2*lo)&(L<2*lo+.6)
        if u.sum()>=30 and v.sum()>=30: P.append([round(lo+.15,2),round(2*lo+.3,2),round(float(e[u].min()/e[v].min()),2)])
    O["half"][str(q0)]=P; O.setdefault("edge",{})[str(q0)]=[[round(x+.15,2),round(float(e[(L>=x)&(L<x+.3)].min()),2)] for x in np.arange(.5,3.7,.1) if ((L>=x)&(L<x+.3)).sum()>=30]; print(q0,P)
# emittance
def bases(js,names):
    E=json.load(open(js)); R={}; o=0
    for n,ln in names:
        for l in open(f"data/{n}.out"):
            r=json.loads(l); R[r["i"]+o]=np.array(r["at"]["YAG4"],float)
        o+=ln
    B=[]
    for j in range(len(E["bases"])):
        if all(5*j+i in R for i in range(5)):
            v=[np.sqrt(R[5*j+i][6]*R[5*j+i][7]) for i in range(5)]; B.append(dict(E["runs"][5*j],e=min(v)))
    return B
g=lambda K,B:np.array([b[K] for b in B]); cols=lambda B:(g("charge_pC",B)/1000,g("laser_sigma_mm",B)/1.875,g("laser_length_ps",B)/6,g("Gun_P_actual",B),g("Gun_phid",B)/10,g("e",B))
TH=np.sqrt((4.73-3.5)/(3*510998.95))*1e3*1.875*.976
M={"power":(lambda c,q,s,l,P,p:c[0]*q**c[1]*s**c[2]*l**c[3]*P**c[4]*np.exp(c[5]*p),[2,.2,.6,0,0,0]),
"plain":(lambda c,q,s,l,P,p:np.sqrt((TH*s)**2+(c[0]*q**c[1]*s**c[2]*l**c[3]*np.exp(c[4]*p))**2),[2,.4,.6,0,0]),
"sum":(lambda c,q,s,l,P,p:TH*s+c[0]*q**c[1]*l**c[2]*np.exp(c[5]*p)+c[3]*s**2*np.exp(c[4]*p),[.5,.5,0,.5,.1,0])}
if os.path.exists("data/e9c.out"):
    old_=bases("data/e9.json",(("e9a",190),("e9b",190))); new=bases("data/e9c.json",(("e9c",0),)); res={}
    for n,(f,c) in M.items():
        r=least_squares(lambda c:np.log(np.abs(f(c,*cols(old_)[:5]))/cols(old_)[5]),c,loss="soft_l1",f_scale=.05); se=np.sqrt(np.diag(np.linalg.pinv(r.jac.T@r.jac))*2*r.cost/(len(old_)-len(c)))
        z=f(r.x,*cols(new)[:5]); y=cols(new)[5]; res[n]=dict(c=r.x.round(3).tolist(),se=se.round(3).tolist(),fresh=[round(float(x),1) for x in np.percentile(100*abs(z/y-1),[50,95,100])]); print(n,res[n])
        if n=="plain": dots=[[round(float(a),2),round(float(b),2)] for a,b in zip(z,y)]
    P=res["plain"]; c=P["c"]; S=res["sum"]; W=res["power"]; pl=lambda q,s:float(np.sqrt((TH*s)**2+(c[0]*q**c[1]*s**c[2])**2))
    O["emit"]=dict(c=c,fresh=P["fresh"],dots=dots,all=res,n=len(new),fit=len(old_),charge2=round(100*(pl(2,1)/pl(1,1)-1)),spot2=round(100*(pl(1,1.2)/pl(1,.6)-1)),
     expert=f"<p>&epsilon;&sup2; = ({TH:.2f} s)&sup2; + ({c[0]:.2f} q<sup>{c[1]:.2f}</sup> s<sup>{c[2]:.2f}</sup> l<sup>{c[3]:.2f}</sup> exp({c[4]:.2f} f))&sup2; in mm mrad, letters as in the first rule, phase f counted from the crest. The first part is the cathode's, {TH/1.875:.2f} mm mrad for each mm of rms spot, fixed by the formula of Dowell and Schmerge <a href='#s-dowell'>[3]</a> and the start of our electrons, not fitted. The second is what the push and the fields leave after the main coil has undone what it can. Standard errors: {', '.join(f'{x:g}' for x in P['se'])}.</p><p>Fitted on {len(old_)} random source settings, each at the least of five currents 8 A apart (10,000 macroparticles, 32 &times; 32 &times; 64); judged on {len(new)} settings computed afterwards: {P['fresh'][0]:.0f} percent off in the middle, {P['fresh'][1]:.0f} in 95 of 100, {P['fresh'][2]:.0f} at worst. A free power law does no better ({W['fresh'][0]:.0f} and {W['fresh'][1]:.0f} percent). Three terms, one of them for late gun phases with the spot squared, do slightly better ({S['fresh'][0]:.0f} and {S['fresh'][1]:.0f}, but {S['fresh'][2]:.0f} at worst). It breaks for wide spots at late gun phases. That cathode and push add in this way is known; the numbers belong to this machine.</p>")
# two pictures below the best current, the first about 60 A and the second about 30 A away
X=[]
for j,(b,I,q) in enumerate(scans("g2","cg2")):
    z=np.sqrt(q["YAG1"][:,4]*q["YAG1"][:,5]); i,m=least(I,z)
    if not np.isfinite(i) or i-65<I[0]: continue
    a,c=np.argmin(abs(I-(i-60))),np.argmin(abs(I-(i-30))); X.append(I[c]+z[c]*(I[c]-I[a])/(z[a]-z[c])-i)
O["two"]=[round(float(x),1) for x in np.percentile(np.abs(X),[50,95])]+[len(X),round(float(np.mean(X)),1)]
import glob
O["fresh_total"]=sum(sum(1 for _ in open(f)) for f in glob.glob("data/*.out") if f[-7:-4] not in("2aa","2ab","2ac","2ad"))
print({k:O[k] if k!="floor" else {a:b for a,b in O[k].items() if a!="dots"} for k in("floor","two","fresh_total")}); json.dump(O,open("data/rules.json","w"))
