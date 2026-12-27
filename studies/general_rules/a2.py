"""Best SolM current from charge, spot, pulse, gun: fitted on the even bases of g2, judged on the odd ones, on g4 (cavities moved too) and on RF-Track."""
from load import *
import sys
def table(g,m):
    R=[]
    for b,I,s in scans(g,m):
        e=dict(b); e.pop("I"); e.setdefault("laser_sigma_mm",1.875); e.setdefault("laser_length_ps",6); e.setdefault("SolBF_current",551.823); e.setdefault("Gun_phid",1.5); e.setdefault("Gun_P_actual",1)
        e["n"]=len(R)
        for c in("YAG1","YAG4"):
            e[c+"I"],e[c+"s"]=least(I,size(s[c])); e[c+"Ie"],e[c+"e"]=least(I,emit(s[c]))
        i=int(np.nanargmin(size(s["YAG4"]))); e["L"]=s["YAG4"][i,8]; e["kept"]=s["YAG4"][:,0].min()/2000; e["K"]=s["YAG1"][i,9]; e["dK"]=s["YAG4"][i,10]
        R.append(e)
    return R
def X(R,form):
    q,s,l,P,p,B=(np.array([r[k] for r in R]) for k in("charge_pC","laser_sigma_mm","laser_length_ps","Gun_P_actual","Gun_phid","SolBF_current"))
    return form(q/1000,s/1.875,l/6,P,p/10,B/551.823-1)
if __name__=="__main__":
    G=table("g2","cg2"); tr=[r for r in G if r["n"]%2==0]; te=[r for r in G if r["n"]%2]; g4=table("g4","cg4")
    print(len(tr),len(te),len(g4))
    from scipy.optimize import least_squares
    for y in("YAG1I","YAG4I","YAG4Ie"):
        ok=lambda R:[r for r in R if np.isfinite(r[y])]
        A,T,F=ok(tr),ok(te),ok(g4); Y=lambda R:np.array([r[y] for r in R])
        # I = I0 * P^a * (1 + b p + c p^2 + d B) + k * P^.. (Q^m s^n l^o)
        def f(c,R): return X(R,lambda q,s,l,P,p,B: c[0]*P**c[1]*(1+c[2]*p+c[3]*p*p+c[4]*B+c[5]*q**c[6]*s**c[7]*l**c[8]))
        r=least_squares(lambda c:f(c,A)-Y(A),[400,.5,0,0,0,.1,.7,-1,-.5],x_scale=[400,1,.1,.1,1,.1,1,1,1])
        print(y,len(A),np.round(r.x,3))
        for n,R in(("train",A),("test",T),("g4",F)):
            d=f(r.x,R)-Y(R); print("  ",n,len(R),"middle %.1f A, 95%% %.1f, worst %.1f, bias %.1f"%(np.median(abs(d)),np.percentile(abs(d),95),abs(d).max(),d.mean()),"spread of Y %.0f"%Y(R).std())
