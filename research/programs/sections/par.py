"""par.py OUT N: how many Pocketbeam runs a minute through Xopt: one process, its own process pool, Dask, libEnsemble; how much of the workers' time is waiting"""
import sys, os, json, time, traceback, numpy as np, xp
from xopt import Xopt, Evaluator, AsynchronousXopt
from xopt.generators.ga.cnsga import CNSGAGenerator
from xopt.generators.random import RandomGenerator
from xopt.generators.bayesian import ExpectedImprovementGenerator
W = int(os.environ["LANES"]); N = int(sys.argv[2])
def gen(kind, v): return RandomGenerator(vocs=v) if kind == "random" else CNSGAGenerator(vocs=v, population_size=32) if kind == "cnsga" else ExpectedImprovementGenerator(vocs=v)
def count(D, w, wall, t0):
    a, b = np.asarray(D["t0"], float), np.asarray(D["t1"], float); ok = a > 0; a, b = a[ok], b[ok]; s = b.max() - a.min()
    return dict(runs=int(len(a)), workers=w, processes=int(len(set(np.asarray(D["pid"])[ok]))), wall=round(wall, 2), start=round(float(a.min() - t0), 2), one_run=round(float(np.mean(b - a)), 3), per_minute=round(60 * len(a) / s, 1), per_minute_with_start=round(60 * len(a) / wall, 1), waiting=round(1 - float((b - a).sum()) / (w * s), 3))
def xo(kind, ex, w, n):
    v = xp.vocs(); g = gen(kind, v); t = time.time(); X = AsynchronousXopt(evaluator=Evaluator(function=xp.sim, executor=ex, max_workers=w), generator=g, vocs=v) if w > 1 and kind != "ei" else Xopt(evaluator=Evaluator(function=xp.sim, executor=ex, max_workers=w), generator=g, vocs=v)
    if kind == "ei": X.random_evaluate(16)
    while X.data is None or len(X.data) < n: X.step()
    d = X.data; bad = int(d["xopt_error"].sum()) if "xopt_error" in d else 0; return dict(count(d, w, time.time() - t, t), errors=bad)
def pool(kind, w, n):
    from concurrent.futures import ProcessPoolExecutor; import multiprocessing as mp
    with ProcessPoolExecutor(w, mp_context=mp.get_context("spawn")) as ex: list(ex.map(abs, range(w))); return xo(kind, ex, w, n)
def dask(kind, w, n):
    from dask.distributed import Client, LocalCluster
    with LocalCluster(n_workers=w, threads_per_worker=1, processes=True, dashboard_address=None, memory_limit=0) as c, Client(c) as cl: return xo(kind, cl.get_executor(pure=False), w, n)
def libe(kind, w, n):
    from libensemble import Ensemble; from libensemble.alloc_funcs.start_only_persistent import only_persistent_gens as af; from libensemble.specs import AllocSpecs, ExitCriteria, GenSpecs, LibeSpecs, SimSpecs
    v = xp.vocs(); g = gen(kind, v)
    if kind == "ei": g.ingest([{**d, **xp.sim(d)} for d in RandomGenerator(vocs=v).generate(16)])
    t = time.time(); al = AllocSpecs(alloc_f=af, user=dict(async_return=kind != "ei")); e = Ensemble(libE_specs=LibeSpecs(gen_on_manager=True, nworkers=w, comms="local", disable_log_files=True, save_every_k_gens=0, save_H_and_persis_on_abort=False), sim_specs=SimSpecs(simulator=xp.sim, vocs=v), alloc_specs=al, gen_specs=GenSpecs(generator=g, vocs=v, batch_size=w, initial_batch_size=w), exit_criteria=ExitCriteria(sim_max=n))
    H, _, flag = e.run(); return dict(count(H[H["sim_ended"]], w, time.time() - t, t), flag=int(flag))
if __name__ == "__main__":
    R = {}
    for nm, f, kind, w, n in (("one process", None, "cnsga", 1, N // W), ("process pool", pool, "cnsga", W, N), ("Dask", dask, "cnsga", W, N), ("libEnsemble", libe, "cnsga", W, N), ("process pool, EI in batches", pool, "ei", W, 100), ("Dask, EI in batches", dask, "ei", W, 100), ("libEnsemble, EI in batches", libe, "ei", W, 100)):
        try: R[nm] = f(kind, w, n) if f else xo(kind, None, 1, n)
        except Exception as e: R[nm] = dict(error=repr(e)[:800]); traceback.print_exc()
        print("@@", nm, R[nm], flush=True); json.dump(dict(R, load=os.getloadavg()), open(sys.argv[1] + f"/par{W}.json", "w"))
