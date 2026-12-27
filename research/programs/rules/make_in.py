"""The settings of the fresh runs: scans of SolM (24 currents) at many bases. box/G.in, box/G.args, data/G.json (the bases)."""
import json, numpy as np
from scipy.stats import qmc
G={}
F=np.linspace(330,560,24)
g1=[dict(charge_pC=q) for q in (100,250,500,750,1000,1250,1500,2000,2500,3000,3500)]
def sob(n,seed,lim):
    u=qmc.Sobol(len(lim),seed=seed).random(n)
    return [{k:round(float(a+(b-a)*x),5) for x,(k,(a,b)) in zip(r,lim.items())} for r in u]
W=dict(charge_pC=(100,3000),laser_sigma_mm=(1.0,2.5),laser_length_ps=(2,10),SolBF_current=(450,650),Gun_phid=(-20,17),Gun_P_actual=(.8,1.3))
g2=sob(128,20261227,W)
g3=[]
for d in (500,1000,2000,3000):
    for s in (.65,.8,1,1.2):
        g3.append(dict(charge_pC=round(d*s**3,3),laser_sigma_mm=1.875*s,laser_length_ps=6*s,laser_rise_ps=.3*s,density=d,scale=s))
g4=sob(32,7,W|dict(L1_P_actual=(.8,1.2),L1_phid=(-25,25),L2_P_actual=(.8,1.2),L2_phid=(-25,25),SolL1_current=(0,120)))
g5=sob(32,11,dict(charge_pC=(200,3000),laser_sigma_mm=(.75,2.0),laser_length_ps=(3,20),Gun_P_actual=(.5,1.0),Gun_phid=(-15,10)))
for b in g5: b.update(SolBF_current=550,work_function_eV=3.63)
O="particles=10000 grid=32x32x64"
for n,g,a in (("g1",g1,O),("g1after",g1,O+" after_yag4=1"),("g2",g2,O),("g3",g3,O),("g4",g4,O),("g5",g5,O+" machine=gun-2016.txt")):
    sc=lambda b:F*np.sqrt(b.get("Gun_P_actual",1))*(0.75 if n=="g5" else 1)
    json.dump([dict(b,I=[round(float(i),3) for i in sc(b)]) for b in g],open(f"data/{n}.json","w"))
    base={} if n=="g5" else {}
    with open(f"box/{n}.in","w") as f:
        for b in g:
            for i in sc(b): f.write(" ".join(f"{k}={v}" for k,v in b.items() if k not in("density","scale"))+f" SolM_current={i:.3f}\n")
    open(f"box/{n}.args","w").write(a+"\n"); print(n,len(g)*24)
open("box/t.in","w").write("".join(open("box/g1.in").readlines()[::33])); open("box/t.args","w").write(O)
# coarse scans (2,000 macroparticles, 16x16x32) of the same settings: where the best currents are
for n in ("g2","g3","g4","g5"):
    open(f"box/c{n}.in","w").write(open(f"box/{n}.in").read()); open(f"box/c{n}.args","w").write("particles=2000 grid=16x16x32"+(" machine=gun-2016.txt" if n=="g5" else "")+"\n")
g6=[]
for d in (300,800,2000):          # the older gun: same density, other size (reference 1.2 mm, 8 ps, edges 1 ps)
    for s in (.65,.8,1,1.25): g6.append(dict(charge_pC=round(d*s**3,3),laser_sigma_mm=round(1.2*s,5),laser_length_ps=8*s,laser_rise_ps=1*s,Gun_P_actual=.5625,Gun_phid=-5,SolBF_current=550,work_function_eV=3.63,density=d,scale=s))
for q in (100,150,200,300,400,600,800,1200,1600,2400,3200): g6.append(dict(charge_pC=q,laser_sigma_mm=1.2,laser_length_ps=8,laser_rise_ps=1,Gun_P_actual=.5625,Gun_phid=-5,SolBF_current=550,work_function_eV=3.63))
g7=[dict(charge_pC=q,laser_sigma_mm=s,laser_length_ps=l,Gun_phid=p) for s,l,p in((1.875,6,1.5),(1.2,6,1.5),(1.875,6,-15),(1.5,10,-5)) for q in (50,100,150,200,300,400,600,800,1200,1600,2400,3200)]
for n,g in (("cg6",g6),("cg7",g7)):
    o=n=="cg6"; J=[np.linspace(150,300,24) if o else F for _ in g]
    json.dump([dict(b,I=[round(float(i),3) for i in j]) for b,j in zip(g,J)],open(f"data/{n[1:]}.json","w"))
    open(f"box/{n}.in","w").write("".join(" ".join(f"{k}={v}" for k,v in b.items() if k not in("density","scale"))+f" SolM_current={i:.3f}\n" for b,j in zip(g,J) for i in j))
    open(f"box/{n}.args","w").write("particles=2000 grid=16x16x32"+(" machine=gun-2016.txt" if o else "")+"\n"); print(n,len(g)*24)
# trade-off between emittance and bunch length: laser, phase and SolM free at three charges, everything else at the start setting
u=qmc.Sobol(4,seed=5).random(1024); T=[]
for q in (300,1000,3000):
    for a in u:
        s,l,p=1+1.5*a[0],2+8*a[1],-20+37*a[2]
        I=436+10.6*p/10-7.8*(p/10)**2+(36-6.6*p/10)*np.log(q/1000*(s/1.875)**-2.2*(l/6)**-.57)+(-15+55*a[3]); T.append(dict(charge_pC=q,laser_sigma_mm=round(s,4),laser_length_ps=round(l,4),Gun_phid=round(p,3),SolM_current=round(I,2)))
json.dump(T,open("data/t8.json","w"))
for j in range(3): open(f"box/t8{j}.in","w").write("".join(" ".join(f"{k}={v}" for k,v in b.items())+"\n" for b in T[1024*j:1024*j+1024])); open(f"box/t8{j}.args","w").write("particles=4000 grid=16x16x32\n")
