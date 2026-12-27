import sys; sys.argv=['pack.py',sys.argv[-1]]; import io,contextlib
b=io.StringIO()
with contextlib.redirect_stdout(b): exec(open('pack.py').read())
print('SHOT pack',b.getvalue().strip(),flush=True)
