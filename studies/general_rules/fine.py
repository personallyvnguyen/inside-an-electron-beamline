"""Fine runs (10,000 on 32x32x64) at five currents round the coarse least-emittance current of 72 bases of g2: data/e9.json, box/e9*.in"""
from a2 import *
G=[r for r in table("g2","cg2") if np.isfinite(r["YAG4Ie"])][:76]; out=[]
for r in G:
    for d in(-16,-8,0,8,16):
        out.append({k:r[k] for k in("charge_pC","laser_sigma_mm","laser_length_ps","SolBF_current","Gun_phid","Gun_P_actual")}|{"SolM_current":round(r["YAG4Ie"]+d,2)})
json.dump(dict(bases=[r["n"] for r in G],runs=out),open("data/e9.json","w"))
h=len(out)//2//5*5
for n,o in(("e9a",out[:h]),("e9b",out[h:])):
    open(f"box/{n}.in","w").write("".join(" ".join(f"{k}={v}" for k,v in b.items())+"\n" for b in o)); open(f"box/{n}.args","w").write("particles=10000 grid=32x32x64\n"); print(n,len(o))
