# linebake.py stage=vis|bake|look dev=OPTIX|METAL size=4096 spp=64 passes=2 limit=1200 pieces=0,1,...: the whole line's light. One direction of
# view for all (an orthographic camera), along the normal where that direction does not see a surface: so nothing has a seam. Finished passes are kept.
import bpy,sys,os,time,math,numpy as np
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
a=dict(x.split('=') for x in sys.argv[sys.argv.index('--')+1:]); t0=time.time(); SZ=int(a.get('size',4096)); dev=a.get('dev','METAL'); lim=float(a.get('limit',1200)); os.makedirs('out',exist_ok=True)
AZ,EL=math.radians(22),math.radians(14); D=np.array([math.sin(AZ)*math.cos(EL),math.cos(AZ)*math.cos(EL),math.sin(EL)])
d=np.load('line.npz'); V,F,C,M,NN,U=(d[k] for k in 'VFCMNU'); mats=[str(x) for x in d['mats']]; lid,piece,part=d['lid'],d['piece'],d['part']; n=len(lid); glass=mats.index('glass'); order=np.argsort(C,kind='stable'); st=np.searchsorted(C[order],np.arange(n+1)); pm=np.zeros(n,int); pm[C]=M
say=lambda *x:print('BAKE',*x,round(time.time()-t0),'s',flush=True)
if a['stage']=='vis':
    from mathutils import Vector; from mathutils.bvhtree import BVHTree
    solid=(lid[C]==0)&(M!=glass); bv=BVHTree.FromPolygons(V.tolist(),F[solid].tolist(),all_triangles=True); full=BVHTree.FromPolygons(V.tolist(),F[M!=glass].tolist(),all_triangles=True); say('trees')
    g=np.random.default_rng(1); T=V[F]; fn=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); ar=np.linalg.norm(fn,axis=1); fn/=np.maximum(ar[:,None],1e-12); seen=np.zeros(n,bool); dirs=g.normal(size=(4096,3)); dirs/=np.linalg.norm(dirs,axis=1,keepdims=True); room={mats.index(m) for m in ('floor','wall','ceil','lamp','glass')}
    for k in range(n):
        if pm[k] in room: seen[k]=1; continue
        f=order[st[k]:st[k+1]]; w=ar[f]
        if w.sum()<1e-9: continue
        m=8 if w.sum()<.004 else 22; pick=g.choice(f,m,p=w/w.sum()); u=g.random((m,2)); u[u.sum(1)>1]=1-u[u.sum(1)>1]; q=T[pick]; P=q[:,0]+(q[:,1]-q[:,0])*u[:,:1]+(q[:,2]-q[:,0])*u[:,1:]; tree=full if lid[k] else bv
        for i in range(m):
            no=fn[pick[i]]; o=Vector(P[i]+no*3e-4); e=dirs[g.integers(0,4096,7)]
            for v in e:
                s=v@no; v=v+no*(1-2*min(s,0)) if s<.05 else v; h=tree.ray_cast(o,Vector(v),.33)
                if h[0] is None: seen[k]=1; break
            if seen[k]: break
    say('seen',int(seen.sum()),'of',n)
    vc=np.zeros(len(V),int); vc[F.ravel()]=np.repeat(C,3); lo=np.full((n,2),9e9);hi=np.full((n,2),-9e9); np.minimum.at(lo,vc,U);np.maximum.at(hi,vc,U); size=np.maximum(hi-lo,1e-5); cnt=np.bincount(vc,minlength=n); mean=lambda x:np.bincount(vc,x,n)/np.maximum(cnt,1)
    r=np.maximum(mean(np.hypot(V[:,1],V[:,2])),.06); dens=np.clip(900*(.17/np.maximum(r,.17))**1.15,120,900); ny=np.full(n,-9.); np.maximum.at(ny,vc,NN[:,1]); nz=np.full(n,-9.); np.maximum.at(nz,vc,NN[:,2]); dens*=np.where(ny<-.3,.4,1)*np.where(nz<-.7,.45,1)
    for m,k in dict(lamp=.1,lampbox=.4,black_steel=.5,ceil=.6,galv=.8,hole=.5,wall=1.1,floor=1.1,label_blue=1.6,label_white=1.6,label_orange=1.6,gasket=.5,copper_in=1.1,epoxy=.4,bore=.4).items(): dens[pm==mats.index(m)]*=k
    def place(ix,k):
        q=np.ceil(np.clip(size[ix]*(dens[ix]*k)[:,None],1.2,SZ-6)).astype(int)+4; rr=q[:,1]>q[:,0]; q[rr]=q[rr][:,::-1]; pos=np.zeros_like(q); sh=[];y=0
        for i in np.lexsort((-q[:,0],-q[:,1])):
            W,H=q[i]
            for s in sh:
                if s[1]+W<=SZ and H<=s[2]: pos[i]=(s[1],s[0]); s[1]+=W; break
            else:
                if y+H>SZ: return None
                sh.append([y,W,H]); pos[i]=(0,y); y+=H
            if len(sh)>50: sh=[s for s in sh if SZ-s[1]>7]
        return pos,q,rr
    uv=np.full((len(U),2),-1.,'f4')
    for p in range(6):
        ix=np.where(seen&(piece==p)&(pm!=glass))[0]; x,y=.1,5.
        for _ in range(9): m=(x*y)**.5; x,y=(m,y) if place(ix,m) else (x,m)
        pos,q,rr=place(ix,x); inv=np.full(n,-1); inv[ix]=np.arange(len(ix)); v=np.where(inv[vc]>=0)[0]; i=inv[vc[v]]; u=(U[v]-lo[vc[v]])/size[vc[v]]; u=np.where(rr[i][:,None],u[:,::-1],u); uv[v]=(pos[i]+2+u*(q[i]-4))/SZ; say('piece',p,'patches',len(ix),'texels a metre near the beam',int(900*x))
    np.savez('out/lineuv.npz',uv=uv,seen=seen); sys.exit()
import scene as S, mats as MM
S.clean(); S.setup(dev,int(a.get('spp',64))); sc=bpy.context.scene; mt=MM.make(); w=np.load('out/lineuv.npz') if os.path.exists('out/lineuv.npz') else None; uv=np.where(w['uv']<0,-3,w['uv']) if w is not None else U*0
cn=np.full(n,9.); np.minimum.at(cn,np.repeat(C,3),(NN@D)[F.ravel()]); front=cn>.3
def obj(name,keep):
    f=F[keep]
    if len(f)==0: return None
    use=np.unique(f); mp=np.zeros(len(V),int); mp[use]=np.arange(len(use)); f=mp[f]; me=bpy.data.meshes.new(name); me.vertices.add(len(use)); me.vertices.foreach_set('co',V[use].ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index',f.ravel().astype('i4')); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start',np.arange(0,f.size,3)); me.polygons.foreach_set('material_index',M[keep].astype('i4')); me.polygons.foreach_set('use_smooth',np.ones(len(f),bool))
    for k,s in (('m',U),('atlas',uv)): l=me.uv_layers.new(name=k); l.data.foreach_set('uv',s[use][f.ravel()].ravel().astype('f4'))
    me.uv_layers.active=me.uv_layers['atlas']; vr=np.zeros(len(use),'f4'); vr[f.ravel()]=np.repeat(d['rnd'][C[keep]],3); at=me.attributes.new('rnd','FLOAT','POINT'); at.data.foreach_set('value',vr)
    for k in mats: me.materials.append(mt[k])
    me.update(); me.normals_split_custom_set_from_vertices(NN[use].tolist()); o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); return o
ob={}; seen=w['seen'] if w is not None else np.ones(n,bool)
for p in range(6):
    for l in (0,1):
        for k in (0,1): ob[p,l,k]=obj(f'p{p}{l}{k}',(piece[C]==p)&(lid[C]==l)&(front[C]==(k==0))&(M!=glass)&(True if l==0 else seen[C]))
def lids(show):
    for (p,l,k),o in ob.items():
        if o and l: o.hide_render=not show
say('scene ready')
if a['stage']=='look':
    CAM={'end':(19.55,1.35,.42,-2.93,-.13,0,1040,1500,1000),'side':(1.75,.62,.17,-1.45,-.23,0,1500,1500,1000),'mid':(12.9,1.5,.3,-2.45,-.22,0,1300,1500,1000),'photo':(3.502,1.479,.329,-2.281,-.113,-.004,1105.,1549,1155),'tank':(4.6,1.0,.35,-2.2,-.3,0,1300,1500,1000)}
    for v in a['views'].split(','): lids(not v.endswith('+')); q=CAM[v.rstrip('+')]; o=S.camera(q[:7],q[7],q[8],float(a.get('res',.7))); sc.render.filepath=f"{os.getcwd()}/out/{a.get('tag','l')}-{v.replace('+','open')}.exr"; bpy.ops.render.render(write_still=True); S.npy(sc.render.filepath); os.remove(sc.render.filepath); say('view',v); bpy.data.objects.remove(o)
    sys.exit()
sc.cycles.use_denoising=False; cd=bpy.data.cameras.new('o'); cd.type='ORTHO'; cam=bpy.data.objects.new('o',cd); bpy.context.collection.objects.link(cam); from mathutils import Vector
cam.rotation_euler=Vector(D).to_track_quat('Z','Y').to_euler(); cam.location=Vector(D)*5; sc.camera=cam; tag=a.get('tag','w'); todo=[int(x) for x in a.get('pieces','0,1,2,3,4,5').split(',')]
lids(False); mid=[1.3,4.9,8.1,10.9,13.6,16.6]
for p in todo:
    f=f'out/{tag}{p}-pano'
    if os.path.exists(f+'.npy'): continue
    c=bpy.data.cameras.new('p'); q=bpy.data.objects.new('p',c); bpy.context.collection.objects.link(q); q.location=(mid[p],.85,.22); q.rotation_euler=(1.5707963,0,0); c.type='PANO'
    try: c.panorama_type='EQUIRECTANGULAR'
    except Exception: c.cycles.panorama_type='EQUIRECTANGULAR'
    sc.camera=q; sc.render.resolution_x,sc.render.resolution_y=1024,512; sc.cycles.use_denoising=True; sc.render.filepath=f'{os.getcwd()}/{f}.exr'; bpy.ops.render.render(write_still=True); S.npy(sc.render.filepath); os.remove(sc.render.filepath); sc.camera=cam; sc.cycles.use_denoising=False
say('round pictures')
img=bpy.data.images.new('atlas',SZ,SZ,alpha=False,float_buffer=True); img.colorspace_settings.name='Non-Color'; b=sc.render.bake; b.margin=2; b.use_clear=True
for m in mt.values(): q=m.node_tree.nodes.new('ShaderNodeTexImage'); q.image=img; m.node_tree.nodes.active=q; q.select=True
def bake(objs,kind,view):
    objs=[o for o in objs if o]
    if not objs: return np.zeros((SZ,SZ,3),'f4')
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.context.view_layer.objects.active=objs[0]; b.view_from=view; k=sc.cycles.samples
    if kind=='NORMAL': sc.cycles.samples=1; b.normal_space='OBJECT'
    bpy.ops.object.bake(type=kind); sc.cycles.samples=k; x=np.empty(SZ*SZ*4,'f4'); img.pixels.foreach_get(x); return x.reshape(SZ,SZ,4)[...,:3].copy()
G=f'out/{tag}-guides'
if a.get('guides','1')=='1':   # colour and direction of every place, for the denoiser
    for p in todo:
        f=f'out/{tag}{p}-guide.npy'
        if os.path.exists(f): continue
        k0=sc.cycles.samples; sc.cycles.samples=8; b.use_pass_direct=b.use_pass_indirect=False; b.use_pass_color=True; tot=np.zeros((SZ,SZ,6),'f4')
        for l in (0,1):
            lids(bool(l)); o=[ob[p,l,0],ob[p,l,1]]; tot[...,:3]+=np.nan_to_num(bake(o,'DIFFUSE','ABOVE_SURFACE')+bake(o,'GLOSSY','ABOVE_SURFACE')); tot[...,3:]+=bake(o,'NORMAL','ABOVE_SURFACE')
        sc.cycles.samples=k0; b.use_pass_direct=b.use_pass_indirect=True; np.save(f,tot.astype('f2'))
    say('guides')
last=0
for k in range(int(a.get('passes',2))):
    for p in todo:
        f=f'out/{tag}{p}-{SZ}-{k:02d}.npy'
        if os.path.exists(f): continue
        if time.time()-t0+last*1.1>lim: say('stops here, time is up',k,p); sys.exit()
        t=time.time(); sc.cycles.seed=k*7+p+1; tot=np.zeros((SZ,SZ,3),'f4')
        for l in (0,1):
            lids(bool(l)); A=bake([ob[p,l,0],ob[p,l,1]],'COMBINED','ACTIVE_CAMERA'); B=bake([ob[p,l,1]],'COMBINED','ABOVE_SURFACE'); N=bake([ob[p,l,1]],'NORMAL','ABOVE_SURFACE'); has=N.sum(2)>.01; c=np.clip(((N*2-1)@D.astype('f4'))/.3,0,1); c=(c*c*(3-2*c))[...,None]; tot+=np.where(has[...,None],B*(1-c)+np.nan_to_num(A)*c,np.nan_to_num(A))
        np.save(f,tot.astype('f2')); last=time.time()-t; say('pass',k,'piece',p,'took',round(last))
