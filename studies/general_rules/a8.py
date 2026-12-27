"""Rule 1 on RF-Track's own solenoid scans (stored, never fitted)."""
from a2 import *
import csv,gzip
C=np.array([.529,436.038,10.642,-7.784,-91.519,35.93,-2.207,-.571,-6.56])
def rule(R): return X(R,lambda q,s,l,P,p,B:P**C[0]*(C[1]+C[2]*p+C[3]*p*p+C[4]*B+(C[5]+C[8]*p)*np.log(q*s**C[6]*l**C[7])))
if __name__=="__main__":
    R=list(csv.DictReader(gzip.open("../../research/data/rftrack_source_study.csv.gz","rt")))
    S=[k for k in R[0] if k.startswith("set.") and k!="set.SolM_current"]; g={}
    for r in R: g.setdefault((r["macroparticles"],)+tuple(r[k] for k in S),[]).append(r)
    for k,v in g.items():
        if len(v)<5: continue
        v=list({float(r['set.SolM_current']):r for r in v}.values()); v.sort(key=lambda r:float(r["set.SolM_current"])); I=np.array([float(r["set.SolM_current"]) for r in v]); z=np.array([float(r["YAG4.rms_x_mm"]) for r in v])
        d=dict(zip(S,k[1:])); b={n:float(d["set."+n]) for n in("charge_pC","laser_sigma_mm","laser_length_ps","Gun_P_actual","Gun_phid","SolBF_current")}
        if len(set(I))<5: continue
        print(v[0]["part"],{a[:8]:round(x,2) for a,x in b.items()},"SolL1",d.get("set.SolL1_current"),len(I),"RF-Track %.0f A, rule %.0f"%(least(I,z)[0],rule([b])[0]),"step %.0f"%np.diff(I).mean())
