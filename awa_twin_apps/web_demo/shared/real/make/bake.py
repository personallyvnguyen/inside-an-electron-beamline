# bake.py dev=METAL|OPTIX|CPU size=4096 spp=64 passes=8 limit=1400: the light as seen from the photographer's place, in passes with their own seed; each finished pass is kept
import bpy,sys,os,time,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import scene as S
a=dict(x.split('=') for x in sys.argv[sys.argv.index('--')+1:]); t0=time.time(); size=int(a.get('size',2048)); dev=a.get('dev','METAL'); tag=a.get('tag','b'); lim=float(a.get('limit',1400)); os.makedirs('out',exist_ok=True)
if dev in('OPTIX','CUDA') and '00:30'<=time.strftime('%H:%M')<'06:30' : print('BAKE refused: the card is TagBalls\' until 06:30'); sys.exit(4)
S.clean(); S.setup(dev,int(a.get('spp',64))); at=np.load('out/atlas.npz'); o=S.load(uv2=np.where(at['uv']<0,-3,at['uv'])); sc=bpy.context.scene; sc.cycles.use_denoising=False; S.camera((3.502,1.479,.329,-2.281,-.113,-.004,1105.),1549,1155,.5).data.shift_y=-192/1549
pano=f'out/{tag}-pano.exr'
if not os.path.exists(pano):
    c=bpy.data.cameras.new('p'); q=bpy.data.objects.new('p',c); bpy.context.collection.objects.link(q); q.location=(1.9,.85,.22); q.rotation_euler=(1.5707963,0,0); c.type='PANO'
    try: c.panorama_type='EQUIRECTANGULAR'
    except Exception: c.cycles.panorama_type='EQUIRECTANGULAR'
    h=sc.camera; sc.camera=q; sc.render.resolution_x,sc.render.resolution_y=1024,512; sc.cycles.use_denoising=True; sc.render.filepath=f'{os.getcwd()}/{pano}'; bpy.ops.render.render(write_still=True); S.npy(sc.render.filepath); sc.camera=h; sc.cycles.use_denoising=False; print('BAKE pano',round(time.time()-t0),flush=True)
img=bpy.data.images.new('atlas',size,size,alpha=False,float_buffer=True); img.colorspace_settings.name='Non-Color'
for m in o.data.materials: n=m.node_tree.nodes.new('ShaderNodeTexImage'); n.image=img; m.node_tree.nodes.active=n; n.select=True
bpy.context.view_layer.objects.active=o; o.select_set(True); b=sc.render.bake; b.margin=2; b.use_clear=True; b.view_from='ACTIVE_CAMERA'
last=0
for k in range(int(a.get('passes',4))):
    f=f'out/{tag}-{size}-{k:02d}.npy'
    if os.path.exists(f): continue
    if time.time()-t0+last*1.1>lim: print('BAKE stops here, time is up',k); break
    t=time.time(); sc.cycles.seed=k+1; bpy.ops.object.bake(type='COMBINED'); p=np.empty(size*size*4,'f4'); img.pixels.foreach_get(p); np.save(f,p.reshape(size,size,4)[...,:3].astype('f2')); last=time.time()-t; print('BAKE pass',k,round(last),'s',flush=True)
