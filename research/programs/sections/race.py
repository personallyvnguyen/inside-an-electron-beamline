"""race.py OUT N SEEDS METHODS: the programs on one problem (xp.py: cathode to YAG4, 1 nC, eight knobs, least emittance; none lost, all on the screen, energy 99 percent), N runs each (four times as many for those that need no time to think), the same start"""
import sys, os, json, time, subprocess, pathlib, traceback, numpy as np, multiprocessing as mp
import xp, prob
out = pathlib.Path(sys.argv[1]) / ("race" + sys.argv[2]); out.mkdir(exist_ok=True); N = int(sys.argv[2]); Q = 1000.; ST = {n: float(prob.START[n]) for n in xp.V8}
def rows(X): return [dict(x={n: float(r[n]) for n in xp.V8}, **{k: float(r[k]) for k in ("e", "K", "lost", "off", "low", "f", "t0", "t1") if k in r}) for r in X.data.to_dict("records")]
def go(a):
    m, s = a; N = globals()["N"] * (1 if m in ("ei", "mobo") else 4); f = out / f"{m}.{s}.json"
    if f.exists(): return
    import torch, pandas as pd, random; torch.set_num_threads(1); torch.manual_seed(s); np.random.seed(s); random.seed(s); t = time.time()
    from xopt import Xopt, Evaluator; from gest_api.vocs import VOCS
    try:
        if m == "ladder":
            l = out / f"ladder.{s}.lines"; r = subprocess.run([sys.executable, "ladder.py", str(l), "emittance", str(Q), str(s), str(N // 8), "8"], env={**os.environ, "LANES": "1"}, capture_output=True, text=True); R = [dict(x=o["x"], **o["m"]) for o in map(json.loads, open(l))]
            if not R: raise RuntimeError(r.stderr[-1500:])
        elif m == "cma":
            import ladder; R = []; lo = np.array([prob.bounds(Q)[n][0] for n in xp.V8]); hi = np.array([prob.bounds(Q)[n][1] for n in xp.V8])
            def ask(X):
                y = []
                for u in X: x = dict(zip(xp.V8, (lo + np.array(u) * (hi - lo)).tolist())); R.append(dict(x=x, **xp.sim(x, Q))); y.append(R[-1]["f"])
                return np.array(y)
            u0 = (np.array([ST[n] for n in xp.V8]) - lo) / (hi - lo); ask([u0]); ladder.evolve(u0, .2, ask, lambda: N - len(R), np.random.default_rng(s))
        else:
            two = m in ("mobo", "cnsga2"); v = xp.vocs(two=two, extra=("t0", "t1", "pid", "f") + (("low",) if two else ()))
            rng = np.random.default_rng(s); b = prob.bounds(Q); first = [ST] + [{n: float(rng.uniform(*b[n])) for n in xp.V8} for _ in range(15)]  # the same 16 for all programs that begin with a sample
            if m == "neldermead":
                from xopt.generators.sequential.neldermead import NelderMeadGenerator
                v = VOCS(variables={n: list(b[n]) for n in xp.V8}, objectives={"f": "MINIMIZE"}, observables=["e", "K", "lost", "off", "low", "t0", "t1"]); S = np.tile([ST[n] for n in xp.V8], (9, 1)); sg = np.random.default_rng(s).choice([-1, 1], 8)
                for i, n in enumerate(xp.V8): w = .1 * (b[n][1] - b[n][0]); S[i + 1, i] += w * (sg[i] if b[n][0] <= S[0, i] + w * sg[i] <= b[n][1] else -sg[i])
                X = Xopt(evaluator=Evaluator(function=xp.sim), generator=NelderMeadGenerator(vocs=v, initial_point=ST, initial_simplex={n: S[:, i].tolist() for i, n in enumerate(xp.V8)}), vocs=v)
                while X.data is None or len(X.data) < N: X.step()
            else:
                if m == "ei": from xopt.generators.bayesian import ExpectedImprovementGenerator as G; g = G(vocs=v)
                elif m == "eiturbo": from xopt.generators.bayesian import ExpectedImprovementGenerator as G; g = G(vocs=v, turbo_controller="OptimizeTurboController")
                elif m == "mobo": from xopt.generators.bayesian.mobo import MOBOGenerator as G; g = G(vocs=v, reference_point=dict(e=8., K=55.))
                elif m in ("cnsga", "cnsga2"): from xopt.generators.ga.cnsga import CNSGAGenerator as G; g = G(vocs=v, population_size=16)
                elif m == "random": from xopt.generators.random import RandomGenerator as G; g = G(vocs=v)
                X = Xopt(evaluator=Evaluator(function=xp.sim), generator=g, vocs=v); X.evaluate_data(pd.DataFrame(first))
                while len(X.data) < N: X.step()
            R = rows(X)
        w = time.time() - t; json.dump(dict(method=m, seed=s, wall=round(w, 1), runs=R), open(f, "w")); ok = [r["f"] for r in R if r["lost"] < 1e-6 and r["off"] < 1e-6 and r["low"] <= 0]; print("@@", m, s, len(R), "runs %.0f s" % w, "best allowed %.4f" % min(ok, default=np.nan), "allowed", len(ok), flush=True)
    except Exception as e: traceback.print_exc(); print("@@ FAILED", m, s, repr(e)[:300], flush=True)
if __name__ == "__main__":
    J = [(m, int(s)) for s in sys.argv[3].split(",") for m in sys.argv[4].split(",")]
    with mp.get_context("spawn").Pool(int(os.environ["LANES"]), maxtasksperchild=1) as p: p.map(go, J, chunksize=1)
