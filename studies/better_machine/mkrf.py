"""mkrf.py OUT: the list for RF-Track (rf.json): both searches of each case, then other cathodes at the better new settings"""
import json, pathlib, sys, jobs
O = pathlib.Path(sys.argv[1]); J = []; G = lambda n, q, s: json.loads((O / f"full_{n}_{q}_{s}.json").read_text())
def add(i, k): J.append(dict(id=i, k=k, n=10000))
B = {q: min((G("new", q, s) for s in (1, 2)), key=lambda r: r["e4"])["k"] for q in ("1000", "2000")}
for q in ("1000", "2000"): add(f"today_{q}", {"charge_pC": float(q), "work_function_eV": jobs.wf(1.05)})
# the search our tracker likes best of each case; both for the new settings at 2 nC
W = lambda n, q: min((1, 2), key=lambda s: G(n, q, s)["e4"])
for n, a in (("new", "new"), ("pulse", "pulse20"), ("gun", "gun120")):
    for q in ("2000", "1000"): add(f"{a}_{q}_{W(n, q)}", G(n, q, W(n, q))["k"])
for q in ("1000", "2000"): add(f"copper_{q}", {**B[q], "work_function_eV": jobs.wf(.55)})
s = 3 - W("new", "2000"); add(f"new_2000_{s}", G("new", "2000", s)["k"])
json.dump(J, open("rf.json", "w")); print(len(J))
