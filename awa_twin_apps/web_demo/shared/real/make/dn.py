# dn.py tag=a4 size=4096: mean of the finished passes, cleaned by Blender's denoiser (runs as a compositing step over an empty picture) -> out/<tag>-<size>-dn.npy
import bpy,sys,os,glob,numpy as np
a=dict(x.split('=') for x in sys.argv[sys.argv.index('--')+1:]); T,S=a['tag'],int(a['size']); f=sorted(glob.glob(f'out/{T}-{S}-[0-9]*.npy')); acc=np.zeros((S,S,3),'f4')
for p in f: acc+=np.minimum(np.nan_to_num(np.load(p).astype('f4')),30)
acc/=len(f); s=bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
c=bpy.data.objects.new('c',bpy.data.cameras.new('c')); bpy.context.collection.objects.link(c); s.camera=c
im=bpy.data.images.new('in',S,S,alpha=False,float_buffer=True); im.colorspace_settings.name='Non-Color'; q=np.ones((S,S,4),'f4'); q[...,:3]=acc; im.pixels.foreach_set(q.ravel()); im.update(); im.filepath_raw=os.getcwd()+'/out/in.exr'; im.file_format='OPEN_EXR'; im.save(); im=bpy.data.images.load(os.getcwd()+'/out/in.exr'); im.colorspace_settings.name='Non-Color'
try: t=bpy.data.node_groups.new('comp','CompositorNodeTree'); s.compositing_node_group=t; t.interface.new_socket('Image',in_out='OUTPUT',socket_type='NodeSocketColor'); o=t.nodes.new('NodeGroupOutput')
except Exception: s.use_nodes=True; t=s.node_tree; t.nodes.clear(); o=t.nodes.new('CompositorNodeComposite')
i=t.nodes.new('CompositorNodeImage'); i.image=im; d=t.nodes.new('CompositorNodeDenoise'); t.links.new(i.outputs[0],d.inputs[0]); guide=os.path.exists(f'out/{T}-guide.npy')
if guide:
    z=np.load(f'out/{T}-guide.npy').astype('f4'); z[...,3:]=np.where(z[...,3:].sum(2,keepdims=True)>.01,z[...,3:]*2-1,0)
    for j,name in ((0,'Albedo'),(3,'Normal')):
        q[...,:3]=np.clip(z[...,j:j+3],0 if j==0 else -1,1); g=bpy.data.images.new(name,S,S,alpha=False,float_buffer=True); g.colorspace_settings.name='Non-Color'; g.pixels.foreach_set(q.ravel()); g.update(); g.filepath_raw=os.getcwd()+f'/out/{name}.exr'; g.file_format='OPEN_EXR'; g.save(); g=bpy.data.images.load(g.filepath_raw); g.colorspace_settings.name='Non-Color'; n=t.nodes.new('CompositorNodeImage'); n.image=g; t.links.new(n.outputs[0],d.inputs[name])
    print('SHOT with guides',flush=True)
t.links.new(d.outputs[0],o.inputs[0])
s.render.engine='CYCLES'; s.cycles.samples=1; s.render.resolution_x=s.render.resolution_y=S; s.render.resolution_percentage=100; s.render.use_compositing=True; s.view_settings.view_transform='Raw'; s.render.image_settings.file_format='OPEN_EXR'; s.render.image_settings.color_depth='16'; s.render.filepath=os.getcwd()+'/out/dn.exr'; bpy.ops.render.render(write_still=True)
r=bpy.data.images.load(s.render.filepath); r.colorspace_settings.name='Non-Color'; p=np.empty(S*S*4,'f4'); r.pixels.foreach_get(p); p=p.reshape(S,S,4)[...,:3]; print('SHOT denoised',len(f),'passes; mean before',acc.mean().round(4),'after',p.mean().round(4),flush=True)
e=lambda x:(np.clip(x/(1+x),0,1)**(1/2.2)*255+.5).astype('u1'); np.save(f'out/{T}-{S}-dn.npy',e(p if guide else p*.85+acc*.15)); [os.remove('out/'+x) for x in ('in.exr','dn.exr')]

if a.get('webp'):
    w=bpy.data.images.new('w',S,S,alpha=False); w.colorspace_settings.name='Non-Color'; q[...,:3]=np.load(f'out/{T}-{S}-dn.npy').astype('f4')/255; w.pixels.foreach_set(q.ravel()); w.update(); w.filepath_raw=os.getcwd()+f'/out/{T}.png'; w.file_format='PNG'; w.save(); print('SHOT png',os.path.getsize(f'out/{T}.png')//1000,'kB',flush=True)
