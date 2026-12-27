"""Every number of the page: fits on the even bases, judged on the odd ones, on RF-Track and on the older gun -> data/rules.json"""
from a2 import *
import csv,gzip,os
from scipy.optimize import least_squares
D="../../research/data/"; rd=lambda f:list(csv.DictReader(gzip.open(D+f,"rt"))); O={}; pc=lambda d,*p:[round(float(x),3) for x in np.percentile(np.abs(d),p)]
G=table("g2","cg2"); g4=table("g4","cg4"); tr=[r for r in G if r["n"]%2==0]; te=[r for r in G if r["n"]%2]
f=lambda c,R:X(R,lambda q,s,l,P,p,B:P**c[0]*(c[1]+c[2]*p+c[3]*p*p+c[4]*B+(c[5]+c[8]*p)*np.log(q*s**c[6]*l**c[7])))
ok=lambda R:[r for r in R if np.isfinite(r["YAG4I"])]; Y=lambda R:np.array([r["YAG4I"] for r in ok(R)])
def fit(R): 
    y=Y(R); return least_squares(lambda c:f(c,ok(R))-y,[.5,430,-10,-3,-50,30,-2,-.6,0],x_scale=[1,400,10,10,50,30,1,1,5],loss="soft_l1",f_scale=5).x
c=fit(tr); rng=np.random.default_rng(1); A=ok(tr); bs=np.array([fit([A[i] for i in rng.integers(0,len(A),len(A))]) for _ in range(200)])
q=lambda R:np.array([r["charge_pC"] for r in ok(R)])
O["best"]=dict(c=c.round(4).tolist(),se=bs.std(0).round(3).tolist(),double=round(float((c[5]+c[8]*.15)*np.log(2)),1),double_se=round(float(((bs[:,5]+bs[:,8]*.15)*np.log(2)).std()),1),test=pc(f(c,ok(te))-Y(te),50,95,100),test_from_400=pc((f(c,ok(te))-Y(te))[q(te)>=400],50,95,100),test_under_400=pc((f(c,ok(te))-Y(te))[q(te)<400],50,95,100),n=len(ok(te)),n_under=int((q(te)<400).sum()),moved=pc(f(c,ok(g4))-Y(g4),50,95,100),n4=len(ok(g4)),spread=round(float(Y(te).std())),laser10=round(float((c[5]+c[8]*.15)*c[6]*np.log(1.1)),1),power10=round(float(440*(1.1**c[0]-1)),1))
# RF-Track's scans
S=[k for k in rd("rftrack_source_study.csv.gz")[0] if k.startswith("set.") and k!="set.SolM_current"]; g={}
for r in rd("rftrack_source_study.csv.gz"): g.setdefault((r["macroparticles"],)+tuple(r[k] for k in S),{})[float(r["set.SolM_current"])]=float(r["YAG4.rms_x_mm"])
W=[]
for k,v in g.items():
    if len(v)<5: continue
    I=np.array(sorted(v)); z=np.array([v[i] for i in I]); i,_=least(I,z)
    if not np.isfinite(i): continue
    b={n:float(dict(zip(S,k[1:]))["set."+n]) for n in("charge_pC","laser_sigma_mm","laser_length_ps","Gun_P_actual","Gun_phid","SolBF_current")}; b["YAG4I"]=i; W.append((b,i,float(f(c,[b])[0]),len(I)))
O["rftrack"]=[dict(q=b["charge_pC"],p=b["Gun_phid"],real=round(i,1),rule=round(u,1),n=n) for b,i,u,n in W]
d=np.array([u-i for b,i,u,n in W if b["charge_pC"]>=400]); O["rftrack_error"]=pc(d,50,95,100)+[len(d),round(float(d.mean()),1)]
O["g1"]=[[b["charge_pC"]]+[round(x,3) for y in("YAG4","YAG1") for x in least(I,size(s[y]))] for b,I,s in scans("g1")]
O["curve"]=[[int(x),round(float(f(c,[dict(charge_pC=x,laser_sigma_mm=1.875,laser_length_ps=6,Gun_P_actual=1,Gun_phid=1.5,SolBF_current=551.823,YAG4I=1)])[0]),1)] for x in range(250,3501,50)]
lin=np.polyfit([r[0] for r in O["g1"]],[r[1] for r in O["g1"]],1); O["line"]=dict(per500=round(lin[0]*500,1),worst=round(float(max(abs(np.polyval(lin,r[0])-r[1]) for r in O["g1"])),1))
# shape: k from settings (even), judged on odd at 15 to 60 A away
P=[]
for j,(b,I,s) in enumerate(scans("g2","cg2")):
    z=size(s["YAG1"]); i,m=least(I,z)
    if not np.isfinite(i): continue
    for side in(-1,1):
        u=((I-i)*side>15)&((I-i)*side<60)
        if u.sum()>2: P.append((j,side,np.median(np.sqrt(np.maximum(z[u]**2-m*m,0))/abs(I[u]-i)),np.abs(np.sqrt(m*m+(np.median(np.sqrt(np.maximum(z[u]**2-m*m,0))/abs(I[u]-i))*(I[u]-i))**2)/z[u]-1).max(),b["charge_pC"]))
P=np.array(P); a=P[P[:,0]%2==1]; O["shape"]=dict(below=pc(P[P[:,1]<0,2],5,50,95),above=pc(P[P[:,1]>0,2],5,50,95),shape_error_pct=pc(100*a[:,3],50,95),n=len(P))
T={}
for r in rd("stored_grid.csv.gz"):
    if r["macroparticles"]=="10000" and float(r["set.DQ4_K1"])==0 and float(r["set.DT8_strength_x"])==0: T[r["set.Gun_phid"],float(r["set.charge_pC"]),float(r["set.SolM_current"])]=(float(r["YAG1.rms_x_mm"]),float(r["YAG4.rms_x_mm"]))
O["grid"]={p:{str(int(q)):[[i,*T[p,q,i]] for (a,b,i) in sorted(T) if a==p and b==q] for q in(100.,500.,1000.,2000.,3000.)} for p in sorted({k[0] for k in T})}
O["shape_curves"]={str(b["charge_pC"]):[[round(float(i-least(I,size(s["YAG1"]))[0]),1),round(float(v),3)] for i,v in zip(I,size(s["YAG1"]))] for b,I,s in scans("g1") if b["charge_pC"] in(250,1000,3000)}
# steering
K={}
for r in rd("knobs_alone.csv.gz"):
    if r["design"]=="alone_2000pC":
        for k in r:
            if k.startswith("set.DT") and k.endswith("_x") and abs(float(r[k]))>1e-9: K.setdefault(k[4:-11],[]).append((float(r[k]),float(r["YAG7.rms_x_mm"]),float(r["YAG4.emit_x_mm_mrad"])))
z0=[float(r["YAG7.rms_x_mm"]) for r in rd("knobs_alone.csv.gz") if r["design"]=="alone_2000pC" and all(abs(float(r[k]))<1e-9 for k in r if k.startswith("set.DT"))][0]
O["steer"]={k:round(100*max(abs(v[1]/z0-1) for v in V),2) for k,V in K.items()}
# scaling
O["scaled"]=[[b["density"],b["scale"],round(b["charge_pC"]),*[round(x,2) for x in least(I,size(s["YAG4"]))]] for b,I,s in scans("g3","cg3")]
if os.path.exists("data/cg6.out"):
    Z=scans("g6","cg6"); O["old_scaled"]=[[b["density"],b["scale"],round(b["charge_pC"]),*[round(x,2) for x in least(I,size(s["YAG4"]))]] for b,I,s in Z if "density" in b]; O["old_charge"]=[[b["charge_pC"],*[round(x,2) for x in least(I,size(s["YAG4"]))]] for b,I,s in Z if "density" not in b]
    v=np.array([x for x in O["old_charge"] if x[0]>=400 and np.isfinite(x[1])]); m=np.polyfit(np.log(v[:,0]/1000),v[:,1],1); O["old_double_pct"]=round(100*m[0]*np.log(2)/m[1],2); O["old_double_A"]=round(m[0]*np.log(2),1); O["old_err"]=round(float(abs(np.polyval(m,np.log(v[:,0]/1000))-v[:,1]).max()),1)
    y=c[1]+1.49-.19; O["new_double_pct"]=round(100*O["best"]["double"]/y,2)
json.dump(O,open("data/rules.json","w"),default=float); print(json.dumps({k:v for k,v in O.items() if k not in("curve","grid","shape_curves","rftrack")},default=float,indent=0)[:6000])
