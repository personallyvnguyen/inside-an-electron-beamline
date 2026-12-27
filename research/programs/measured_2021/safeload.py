"""Read pickles and torch files without running anything in them: only the named classes are let through."""
import pickle, zipfile, io, sys, numpy as np
OK = {('numpy.core.multiarray','_reconstruct'),('numpy._core.multiarray','_reconstruct'),('numpy.core.multiarray','scalar'),('numpy._core.multiarray','scalar'),
      ('numpy','ndarray'),('numpy','dtype'),('collections','OrderedDict'),('builtins','slice'),('builtins','set'),('_codecs','encode'),
      ('pandas.core.frame','DataFrame'),('pandas.core.internals.managers','BlockManager'),('pandas.core.series','Series'),('pandas._libs.internals','_unpickle_block'),
      ('pandas.core.indexes.base','Index'),('pandas.core.indexes.base','_new_Index'),('pandas.core.indexes.range','RangeIndex'),
      ('pandas.core.indexes.numeric','Int64Index'),('pandas.core.indexes.numeric','Float64Index')}
class U(pickle.Unpickler):
    def find_class(self, m, n):
        if (m, n) not in OK: raise pickle.UnpicklingError(f'refused: {m}.{n}')
        if m.startswith('pandas.core.indexes.numeric'): m, n = 'pandas.core.indexes.base', 'Index'
        return super().find_class(m, n)
def pkl(p): return U(open(p,'rb')).load()
class Bag:                                  # stands in for the authors' own class: holds the attributes, runs nothing
    def __setstate__(self, s): self.state = s
    def __new__(cls, *a, **k): return object.__new__(cls)
T = dict(DoubleStorage='<f8', FloatStorage='<f4', LongStorage='<i8', IntStorage='<i4', ByteStorage='u1', BoolStorage='?', HalfStorage='<f2')
def tensor(st, off, size, stride, *a):
    return np.lib.stride_tricks.as_strided(st[off:], size, [s*st.itemsize for s in stride]).copy() if size else st[off]
def pt(p):
    z = zipfile.ZipFile(p); main = [n for n in z.namelist() if n.endswith('/data.pkl')][0]; root = main[:-8]
    class P(pickle.Unpickler):
        def find_class(self, m, n):
            if (m, n) == ('torch._utils','_rebuild_tensor_v2'): return tensor
            if (m, n) == ('torch._utils','_rebuild_parameter'): return lambda d, *a: d
            if m == 'torch' and n in T: return T[n]
            if (m, n) == ('collections','OrderedDict'): return dict
            if n == 'set' and m in ('__builtin__','builtins'): return set
            if (m, n) == ('torch','device'): return lambda *a: a
            if m.startswith('phase_space_reconstruction.') or m.startswith('bmadx.'): print('stand-in for', m, n); return type(n, (Bag,), {})
            raise pickle.UnpicklingError(f'refused: {m}.{n}')
        def persistent_load(self, pid): return np.frombuffer(z.read(root+'data/'+pid[2]), T_of(pid[1]))
    return P(io.BytesIO(z.read(main))).load()
def T_of(x): return x
