"""Sign of the answer to charge: predicted by the best current alone, judged on RF-Track's stored grid and the fresh scans."""
from a2 import *
import csv,gzip
R=[r for r in csv.DictReader(gzip.open("../../research/data/stored_grid.csv.gz","rt")) if float(r["set.DQ4_K1"])==0 and float(r["set.DT8_strength_x"])==0]
for sc in("YAG1","YAG4"):
    for m,ph in sorted({(r["macroparticles"],r["set.Gun_phid"]) for r in R}):
        if m=="2000": continue
        T={(float(r["set.SolM_current"]),float(r["set.charge_pC"])):float(r[sc+".rms_x_mm"]) for r in R if r["macroparticles"]==m and r["set.Gun_phid"]==ph}
        Is=np.array(sorted({k[0] for k in T})); Q=sorted({k[1] for k in T}); b={}
        for q in Q:
            v=np.array([T[i,q] for i in Is]); b[q]=least(Is,v)[0] if 0<v.argmin()<len(v)-1 else (Is[-1] if v.argmin() else Is[0])
        ok=n=mid=0
        for a,c in zip(Q,Q[1:]):
            for i in Is:
                up=T[i,c]>T[i,a]
                if i<=min(b[a],b[c]): n+=1; ok+=up
                elif i>=max(b[a],b[c]): n+=1; ok+=not up
                else: mid+=1
        print(sc,m,ph,"best",{q:round(float(x)) for q,x in b.items()},f"right {ok} of {n}, between {mid}")
