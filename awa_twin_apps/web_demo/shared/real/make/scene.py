import bpy,numpy as np,sys,os,time,math
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import mats
def load(npz='geo.npz',uv2=None,only=None):
    d=np.load(npz); V,NN,F,U,M,C=(d[k] for k in 'VNFUMC'); nm=[str(x) for x in d['mats']]
    me=bpy.data.meshes.new('stretch'); me.from_pydata(V.tolist() if 0 else [],[],[]); me.vertices.add(len(V)); me.vertices.foreach_set('co',V.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index',F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start',np.arange(0,F.size,3)); me.polygons.foreach_set('material_index',M.astype('i4')); me.polygons.foreach_set('use_smooth',np.ones(len(F),bool))
    l=me.uv_layers.new(name='m'); l.data.foreach_set('uv',U[F.ravel()].ravel().astype('f4'))
    if uv2 is not None: l=me.uv_layers.new(name='atlas'); l.data.foreach_set('uv',uv2[F.ravel()].ravel().astype('f4')); me.uv_layers.active=l
    vr=np.zeros(len(V),'f4'); vr[F.ravel()]=np.repeat(d['rnd'][C],3); a=me.attributes.new('rnd','FLOAT','POINT'); a.data.foreach_set('value',vr)
    M_=mats.make()
    for k in nm: me.materials.append(M_[k])
    me.update(); me.validate(); me.normals_split_custom_set_from_vertices(NN.tolist())
    o=bpy.data.objects.new('stretch',me); bpy.context.collection.objects.link(o); return o
def camera(c,w,h,res):
    x,y,z,yaw,pit,rol,f=c; from mathutils import Matrix,Vector
    F=Vector((math.cos(pit)*math.cos(yaw),math.cos(pit)*math.sin(yaw),math.sin(pit)));R=F.cross(Vector((0,0,1))).normalized();U=R.cross(F);R,U=R*math.cos(rol)+U*math.sin(rol),U*math.cos(rol)-R*math.sin(rol)
    cd=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',cd); bpy.context.collection.objects.link(o); o.matrix_world=Matrix(((R.x,U.x,-F.x,x),(R.y,U.y,-F.y,y),(R.z,U.z,-F.z,z),(0,0,0,1))); cd.sensor_width=36; cd.lens=36*f/w; cd.clip_start=.02; s=bpy.context.scene; s.camera=o; s.render.resolution_x=int(w*res); s.render.resolution_y=int(h*res); s.render.resolution_percentage=100; return o
def setup(dev,spp):
    s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.samples=spp; c.use_adaptive_sampling=False; c.max_bounces=10; c.diffuse_bounces=6; c.glossy_bounces=6; c.transmission_bounces=6; c.sample_clamp_indirect=12; c.caustics_reflective=True; c.blur_glossy=.4; c.use_denoising=True
    try: c.denoiser='OPENIMAGEDENOISE'
    except Exception: pass
    if dev!='CPU':
        p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type=dev; p.get_devices()
        for d in p.devices: d.use=d.type==dev
        c.device='GPU'
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[1].default_value=0
    s.view_settings.view_transform='Raw' if 'Raw' in [i.identifier for i in s.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Standard'; s.render.image_settings.file_format='OPEN_EXR'; s.render.image_settings.color_depth='16'
def clean():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)

def npy(exr):
    i=bpy.data.images.load(exr); i.colorspace_settings.name='Non-Color'; w,h=i.size; p=np.empty(w*h*4,'f4'); i.pixels.foreach_get(p); np.save(exr[:-4]+'.npy',p.reshape(h,w,4)[::-1,:,:3].astype('f2')); bpy.data.images.remove(i)
