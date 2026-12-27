"""Straight flight after YAG4: predicted from the beam at YAG4 (size, Twiss), judged on runs without and with the electrons' own push behind YAG4."""
from load import *
A=scans("g1"); B=scans("g1","g1after")
for n,S in(("no push after YAG4",A),("push on",B)):
    for sc,Z in(("YAG5",5.11175),("YAG7",6.42)):
        for b,I,s in S:
            a=s["YAG4"]; al,be=a[:,11],a[:,13]; p=a[:,4]*np.sqrt(np.maximum(1-2*al*Z/be+(1+al**2)*(Z/be)**2,0)); e=100*(p/s[sc][:,4]-1); i=int(np.argmin(a[:,4]))
            if b["charge_pC"] in(100,500,1000,2000,3000): print(n,sc,b["charge_pC"],"middle %.1f%% worst %.0f%% | at narrowest YAG4: %.0f%%"%(np.median(abs(e)),abs(e).max(),e[i]), "size there %.2f -> %.2f"%(a[i,4],s[sc][i,4]))
