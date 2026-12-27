import bpy,sys,os,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import scene as S
a=dict(x.split('=') for x in sys.argv[sys.argv.index('--')+1:]); t=time.time(); S.clean(); S.setup(a.get('dev','METAL'),int(a.get('spp',64))); S.load()
CAM={'photo':(3.502,1.479,.329,-2.281,-.113,-.004,1105.,1549,1155),'near':(3.35,1.0,.35,-2.35,-.28,0,1500,1549,1155),'gun':(1.35,1.25,.45,-2.55,-.3,0,1400,1549,1155),'wide':(4.9,2.4,.6,-2.45,-.22,0,1300,1549,1155)}
os.makedirs('out',exist_ok=True)
for v in a.get('views','photo').split(','):
    c=CAM[v]; o=S.camera(c[:7],c[7],c[8],float(a.get('res',.6))); o.data.shift_y=-192/1549 if v=='photo' else 0; bpy.context.scene.render.filepath=f'{os.getcwd()}/out/{a.get("tag","a")}-{v}.exr'; bpy.ops.render.render(write_still=True); S.npy(bpy.context.scene.render.filepath); print('SHOT',v,round(time.time()-t,1),flush=True); bpy.data.objects.remove(o)
