"""Bound: least emittance x length / charge of every stored run, by charge and by length."""
import csv,gzip,numpy as np
D="../../research/data/"
def rd(f,sel=lambda r:True):
    o=[]
    for r in csv.DictReader(gzip.open(D+f,"rt")):
        try: v=[float(r["set.charge_pC"])/1000,float(r["YAG4.length_ps"]),np.sqrt(float(r["YAG4.emit_x_mm_mrad"])*float(r["YAG4.emit_y_mm_mrad"])),float(r["YAG4.arriving"]),float(r.get("set.laser_sigma_mm") or 1.875)]
        except (ValueError,KeyError): continue
        if v[3]>.985 and sel(r): o.append(v)
    return np.array(o)
if __name__=="__main__":
  for f in("search_best_settings.csv.gz","rftrack_source_study.csv.gz","rftrack_knob_by_knob.csv.gz","stored_grid.csv.gz","emulator_training.csv.gz","knobs_together.csv.gz","knobs_alone.csv.gz"):
      d=rd(f); print(f,len(d))
      if not len(d): continue
      k=d[:,2]*d[:,1]/d[:,0]
      for a,b in((0,.15),(.15,.6),(.6,1.1),(1.1,1.6),(1.6,2.1),(2.1,3.1)):
          u=(d[:,0]>a)&(d[:,0]<=b)
          if u.sum()>5:
              line="   %.2f-%.2f nC n %d least product/nC %.2f, 1%% %.2f |"%(a,b,u.sum(),k[u].min(),np.percentile(k[u],1))
              for lo,hi in((.6,1),(1,1.4),(1.4,1.8),(1.8,2.2),(2.2,2.6),(2.6,3.2),(3.2,4)):
                  w=u&(d[:,1]>lo)&(d[:,1]<=hi); line+=" %s"%("%.2f"%k[w].min() if w.sum()>3 else "-")
              print(line)
