import bpy,os
HERE=os.path.dirname(os.path.abspath(__file__))
class N:
    def __init__(s,name):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.t.nodes.clear(); s.out=s.n('OutputMaterial'); s.b=s.n('BsdfPrincipled'); s.l(s.b.outputs[0],s.out.inputs[0])
        s.uv=s.n('UVMap'); s.uv.uv_map='m'; a=s.n('Attribute'); a.attribute_name='rnd'; s.rnd=a.outputs['Fac']; c=s.n('CombineXYZ'); s.l(s.mul(s.rnd,7.31),c.inputs[0]); s.l(s.mul(s.rnd,13.7),c.inputs[1]); s.l(s.mul(s.rnd,5.),c.inputs[2]); v=s.n('VectorMath'); s.l(s.uv.outputs[0],v.inputs[0]); s.l(c.outputs[0],v.inputs[1]); s.p=v.outputs[0]
        g=s.n('NewGeometry'); s.pos=g.outputs['Position']; s.nor=g.outputs['Normal']; s.bumps=[]
    def n(s,k): return s.t.nodes.new('ShaderNode'+k)
    def l(s,a,b): s.t.links.new(a,b)
    def math(s,op,a,b=None,c=None,clamp=False):
        q=s.n('Math'); q.operation=op; q.use_clamp=clamp
        for i,v in enumerate((a,b,c)):
            if v is None: continue
            if hasattr(v,'links') or hasattr(v,'node'): s.l(v,q.inputs[i])
            else: q.inputs[i].default_value=v
        return q.outputs[0]
    def mul(s,a,b): return s.math('MULTIPLY',a,b)
    def add(s,a,b,clamp=False): return s.math('ADD',a,b,clamp=clamp)
    def ramp(s,v,a,b,o0=0,o1=1):
        q=s.n('MapRange'); q.clamp=True; q.interpolation_type='SMOOTHSTEP'; s.l(v,q.inputs[0])
        for i,x in ((1,a),(2,b),(3,o0),(4,o1)): q.inputs[i].default_value=x
        return q.outputs[0]
    def scale(s,v,x,y,z=1):
        q=s.n('VectorMath'); q.operation='MULTIPLY'; s.l(v,q.inputs[0]); q.inputs[1].default_value=(x,y,z); return q.outputs[0]
    def noise(s,sc,det=4,ro=.55,st=(1,1),vec=None):
        q=s.n('TexNoise'); q.inputs['Scale'].default_value=sc; q.inputs['Detail'].default_value=det; q.inputs['Roughness'].default_value=ro; s.l(s.scale(vec or s.p,st[0],st[1]),q.inputs['Vector']); return q.outputs[0]
    def img(s,f,m,rot=False,vec=None,color=False):
        """a scan, its picture m metres wide"""
        q=s.n('TexImage'); q.image=bpy.data.images.load(f'{HERE}/tex/{f}.jpg',check_existing=True); q.image.colorspace_settings.name='sRGB' if color else 'Non-Color'
        v=s.scale(vec or s.p,1/m,1/m)
        if rot: r=s.n('VectorRotate'); r.rotation_type='Z_AXIS'; r.inputs['Angle'].default_value=1.5708; s.l(v,r.inputs['Vector']); v=r.outputs[0]
        s.l(v,q.inputs[0])
        if color: return q.outputs[0]
        w=s.n('RGBToBW'); s.l(q.outputs[0],w.inputs[0]); return w.outputs[0]
    def mix(s,f,a,b):
        q=s.n('Mix'); q.data_type='RGBA'
        for i,v in ((0,f),(6,a),(7,b)):
            if hasattr(v,'node'): s.l(v,q.inputs[i])
            else: q.inputs[i].default_value=(*v,1) if isinstance(v,tuple) else v
        return q.outputs[2]
    def ao(s,d): q=s.n('AmbientOcclusion'); q.samples=6; q.inputs['Distance'].default_value=d; return q.outputs['AO']
    def bump(s,h,dist):  s.bumps.append((h,dist))
    def edge(s,r):
        q=s.n('Bevel'); q.samples=4; q.inputs[0].default_value=r; d=s.n('VectorMath'); d.operation='DOT_PRODUCT'; s.l(q.outputs[0],d.inputs[0]); s.l(s.nor,d.inputs[1]); return s.math('SUBTRACT',1.0,d.outputs['Value'])
    def up(s): q=s.n('SeparateXYZ'); s.l(s.nor,q.inputs[0]); return q.outputs[2]
    def end(s,col,rough,metal=0,**k):
        i=s.b.inputs
        for key,v in (('Base Color',col),('Roughness',rough),('Metallic',metal)):
            if hasattr(v,'node'): s.l(v,i[key])
            else: i[key].default_value=(*v,1) if isinstance(v,tuple) else v
        for key,v in k.items():
            key=key.replace('_',' ')
            if hasattr(v,'node'): s.l(v,i[key])
            else: i[key].default_value=v
        prev=None
        for h,d in s.bumps:
            q=s.n('Bump'); q.inputs['Distance'].default_value=d; q.inputs['Strength'].default_value=1; s.l(h,q.inputs['Height'])
            if prev: s.l(prev,q.inputs['Normal'])
            prev=q.outputs[0]
        if prev: s.l(prev,i['Normal'])
        return s.m
WEAR=dict(alu=1.,alu_cut=.8,milled=.75,cast=1.2,zinc=1.2,galv=1.3,sheet=.55,steel=.35,bolt=1.)
def metal(name,col,rough,var=.08,grain=.05,grainsc=(900,14),finger=.12,grime=.55,tint=None,dust=.25,bump=1e-5,wav=0,spots=0):
    n=N(name); g=n.noise(1,3,.6,grainsc); big=n.noise(9,4,.6); r=n.add(n.add(n.mul(n.math('SUBTRACT',g,.5),grain*2),n.mul(n.math('SUBTRACT',big,.5),var*2)),rough); r=n.add(r,n.mul(n.img('finger',.16),finger)); r=n.add(r,n.mul(n.img('smear',.35),finger*.8))
    pr=n.add(n.mul(n.rnd,.10),.93); c=n.mix(1.0,col,col); q=n.n('HueSaturation'); q.inputs['Color'].default_value=(*col,1); n.l(pr,q.inputs['Value']); c=q.outputs[0]
    if tint: c=n.mix(n.ramp(n.noise(14,5,.65),.45,.75),c,tint)
    if name in WEAR:
        k=WEAR[name]; sc=n.math('MAXIMUM',n.ramp(n.noise(1,4,.75,(9,420)),.70,.74),n.ramp(n.noise(1,4,.75,(300,11)),.72,.76)); r=n.add(r,n.mul(sc,.22*k)); c=n.mix(n.mul(sc,.22*k),c,tuple(min(1,x*1.25) for x in col)); st=n.ramp(n.noise(13,8,.78),.57,.74); c=n.mix(n.mul(st,.34*k),c,(.30,.26,.19)); r=n.add(r,n.mul(st,.16*k)); dk=n.ramp(n.noise(55,4,.8),.69,.75); c=n.mix(n.mul(dk,.45*k),c,(.10,.09,.075))
    a=n.ramp(n.ao(.02),.25,.85,1,0); c=n.mix(n.mul(a,grime),c,tuple(x*.28 for x in col)); r=n.add(r,n.mul(a,.2))
    d=n.mul(n.ramp(n.up(),.6,.98),n.mul(n.ramp(n.img('dust',.3),.05,.6,.35,1),dust)); c=n.mix(d,c,(.50,.49,.45)); r=n.add(r,n.mul(d,.35),True)
    if bump: n.bump(g,bump)
    if wav: n.bump(n.noise(7,2,.4),wav)
    return n.end(c,r,n.math('SUBTRACT',1.0,n.mul(d,.8)))
def paint(name,col,rough,coat=0,chips=0,dust=.3,grime=.5,orange=1.5e-5,chipcol=(.35,.34,.32),var=.12,finger=.12,spec=.5):
    n=N(name); v=n.noise(5,5,.6); c=n.mix(n.ramp(v,.3,.75),tuple(x*(1-var) for x in col),tuple(min(1,x*(1+var*.6)) for x in col)); r=n.add(rough,n.add(n.mul(n.img('smear',.4),finger),n.mul(n.img('finger',.2),finger*.7)))
    a=n.ramp(n.ao(.03),.25,.9,1,0); c=n.mix(n.mul(a,grime),c,tuple(x*.35 for x in col))
    d=n.mul(n.ramp(n.up(),.55,.98),n.mul(n.ramp(n.img('dust',.3),.03,.6,.35,1),dust)); c=n.mix(d,c,(.52,.50,.45)); r=n.add(r,n.mul(d,.4),True); m=0.
    if chips:
        e=n.mul(n.ramp(n.edge(.0022),.02,.18),n.ramp(n.noise(60,5,.7),.52,.60)); s=n.ramp(n.noise(38,6,.75),.735,.75); e=n.math('MAXIMUM',e,n.mul(s,chips)); c=n.mix(e,c,chipcol); r=n.add(r,n.mul(e,.2)); n.bump(n.math('SUBTRACT',1.,e),6e-5)
    if orange: n.bump(n.noise(420,2,.5),orange)
    return n.end(c,r,m,Coat_Weight=coat,Coat_Roughness=.12,Specular_IOR_Level=spec)
def make():
    M={}
    A=lambda k,m:M.__setitem__(k,m)
    A('alu',metal('alu',(.62,.635,.63),.36,.04,.05,(1300,5),.05,.75,(.57,.585,.58),.14,1.2e-5)); A('alu_cut',metal('alu_cut',(.64,.64,.63),.34,.06,.10,(700,40),.1,.6))
    A('milled',metal('milled',(.67,.675,.665),.33,.035,.05,(520,26),.05,.6,(.635,.64,.63),.10,1.2e-5)); A('cast',metal('cast',(.62,.62,.60),.42,.06,.05,(300,300),.05,.8,None,.3,4e-5))
    A('steel',metal('steel',(.58,.565,.54),.17,.04,.05,(28,900),.06,.75,(.56,.54,.505),.08,5e-6)); A('chrome',metal('chrome',(.66,.65,.63),.07,.03,.02,(28,900),.10,.4,None,.12,0)); A('bolt',metal('bolt',(.56,.54,.51),.24,.08,.05,(400,400),.05,.9,None,.15,0)); A('zinc',metal('zinc',(.60,.61,.63),.30,.08,.05,(300,300),.05,.85,(.52,.51,.45),.2,8e-6)); A('brass',metal('brass',(.62,.42,.15),.27,.08,.05,(200,200),.05,.8,(.42,.26,.10),.15,0)); A('galv',metal('galv',(.48,.50,.51),.44,.10,.05,(60,60),.05,.8,(.40,.42,.43),.35,2e-5)); A('gasket',metal('gasket',(.55,.28,.16),.4,dust=0))
    # rolled sheet: fine rolling lines along the beam, dents
    A('sheet',metal('sheet',(.70,.70,.68),.30,.04,.05,(1000,7),.05,.4,(.67,.67,.655),.08,8e-6,2.0e-4)); A('sheet_in',metal('sheet_in',(.62,.61,.58),.33,.08,.05,(1000,7),.1,.5,None,0,8e-6,2e-4))
    # copper: machined, then brazed in hydrogen: salmon, with brown bloom and darker rings at the joints
    n=N('copper'); f=n.ramp(n.noise(6,6,.65),.35,.72); c=n.mix(f,(.80,.40,.23),(.66,.30,.15)); c=n.mix(n.mul(n.ramp(n.noise(23,5,.6),.58,.85),.25),c,(.30,.15,.09)); a=n.ramp(n.ao(.03),.3,.95,1,0); c=n.mix(n.mul(a,.7),c,(.16,.075,.04)); r=n.add(n.add(.13,n.mul(f,.08)),n.add(n.mul(n.img('finger',.15),.18),n.mul(n.noise(1,3,.6,(24,900)),.07)),True); n.bump(n.noise(1,2,.5,(20,1100)),4e-6); A('copper',n.end(c,r,1.))
    A('braze',metal('braze',(.50,.36,.24),.38,.1,.08,(200,200),0,.5,(.30,.18,.10),0,3e-5))
    A('blue',paint('blue',(.012,.125,.60),.30,.55,.8,.28,.4,2.2e-5)); A('turq',paint('turq',(.010,.17,.36),.34,.4,1,.34,.45,2.5e-5,(.25,.25,.24)))
    A('wg',paint('wg',(.30,.325,.34),.42,.1,.6,.35)); A('boxgrey',paint('boxgrey',(.37,.385,.37),.45,.1,.5,.4)); A('steelbox',paint('steelbox',(.50,.49,.45),.42,.1,.5,.4)); A('rack',paint('rack',(.17,.18,.19),.45,.1,.4,.3)); A('pump',paint('pump',(.24,.25,.22),.45,.15,.8,.4,.6,3e-5)); A('dark',paint('dark',(.035,.036,.038),.6,0,0,.3)); A('iron',paint('iron',(.045,.05,.055),.45,.2,.8,.3)); A('coil',paint('coil',(.30,.075,.03),.33,.4,0,.25))
    A('black_an',paint('black_an',(.012,.012,.013),.30,0,.6,.35,.2,1e-5,(.45,.45,.45))); A('rubber',paint('rubber',(.016,.016,.017),.50,0,0,.40,.3,3e-5)); A('black_oxide',metal('black_oxide',(.055,.05,.048),.38,.08,.05,(200,200),.05,.5,None,.2,0)); A('black_steel',paint('black_steel',(.022,.023,.024),.5,0,.3,.2)); A('pipe_black',paint('pipe_black',(.02,.021,.022),.42,.1,.5,.4)); A('pipe_red',paint('pipe_red',(.33,.075,.05),.5,0,.6,.5))
    A('hose_red',paint('hose_red',(.42,.022,.022),.36,.1,0,.22,.5,3e-5)); A('hose_green',paint('hose_green',(.012,.20,.085),.36,.1,0,.22,.5,3e-5)); A('cable',paint('cable',(.018,.018,.019),.44,0,0,.3)); A('cable_blue',paint('cable_blue',(.02,.09,.45),.4,0,0,.25)); A('cable_red',paint('cable_red',(.34,.025,.02),.4,0,0,.25)); A('cable_yellow',paint('cable_yellow',(.55,.42,.03),.4,0,0,.25)); A('yellow',paint('yellow',(.60,.62,.03),.45,.1,.3,.3)); A('red_plastic',paint('red_plastic',(.55,.02,.02),.3,.2)); A('ceramic',paint('ceramic',(.74,.72,.67),.25,.4,0,.1)); A('lampbox',paint('lampbox',(.72,.72,.69),.4,.2,0,0))
    for k,c in (('label_blue',(.05,.18,.45)),('label_orange',(.65,.24,.04)),('label_white',(.72,.71,.67))):
        n=N(k); t=n.noise(1,1,.5,(16,260)); A(k,n.end(n.mix(n.ramp(t,.60,.63,0,.85),c,(.85,.85,.82) if k!='label_white' else (.08,.08,.08)),.4))
    n=N('bore'); A('bore',n.end((.055,.055,.052),.5,.6)); n=N('hole'); A('hole',n.end((.05,.05,.045),.9)); n=N('glass'); A('glass',n.end((1.,1.,1.),.01,0,Transmission_Weight=1.,IOR=1.47)); n=N('acryl'); A('acryl',n.end((.80,.86,.84),.12,0,Alpha=.45))
    A('steel_cut',metal('steel_cut',(.62,.61,.59),.30,.03,.10,(30,700),.03,.35,None,0,1.5e-5)); A('milled_cut',metal('milled_cut',(.70,.70,.69),.30,.03,.10,(30,700),.03,.35,None,0,1.5e-5)); A('iron_cut',metal('iron_cut',(.33,.32,.31),.38,.06,.10,(30,600),.05,.5,(.27,.24,.21),0,2e-5)); A('copper_cut',metal('copper_cut',(.80,.47,.33),.30,.03,.04,(500,900),.05,.35,(.78,.45,.31),0,6e-6)); A('cathode',metal('cathode',(.40,.37,.33),.22,.03,.05,(300,300),.0,.2,None,0,0)); A('foil',metal('foil',(.74,.74,.75),.16,.06,.05,(200,200),.05,.5,None,.05,4e-5))
    n=N('copper_in'); f=n.ramp(n.noise(5,5,.6),.3,.75); c=n.mix(f,(.78,.52,.40),(.70,.44,.32)); a=n.ramp(n.ao(.02),.2,.9,1,0); c=n.mix(n.mul(a,.35),c,(.30,.13,.07)); r=n.add(n.add(.15,n.mul(f,.06)),n.mul(n.noise(1,3,.6,(30,900)),.09),True); n.bump(n.noise(1,2,.5,(12,900)),5e-6); A('copper_in',n.end(c,r,1.))
    A('ring',metal('ring',(.56,.54,.50),.36,.08,.06,(20,700),.06,.6,(.44,.40,.34),.2,1.5e-5)); A('cream',paint('cream',(.70,.63,.47),.50,.05,0,.25,.55,4e-5)); A('cable_white',paint('cable_white',(.68,.67,.63),.42,0,0,.2)); A('green_sign',paint('green_sign',(.02,.45,.12),.4,.2)); A('red',paint('red',(.42,.025,.018),.33,.4,1,.32,.45,2.5e-5,(.16,.12,.10))); A('epoxy',paint('epoxy',(.10,.045,.015),.38,.3,0,0,.2,2e-5))
    n=N('stripes'); q=n.n('SeparateXYZ'); n.l(n.pos,q.inputs[0]); w=n.math('FRACT',n.mul(n.add(q.outputs[0],q.outputs[1]),5.5)); A('stripes',n.end(n.mix(n.ramp(w,.49,.51),(.62,.46,.02),(.02,.02,.02)),.5))
    # painted concrete: roller texture, the cast's own waves, stains running down, scuffs low on the wall
    n=N('wall'); w=n.pos; q=n.n('SeparateXYZ'); n.l(w,q.inputs[0]); cxz=n.n('CombineXYZ'); n.l(n.add(q.outputs[0],n.mul(q.outputs[1],1.)),cxz.inputs[0]); n.l(q.outputs[2],cxz.inputs[1]); w=cxz.outputs[0]
    big=n.noise(1.1,5,.6,(1,1),w); c=n.mix(n.ramp(big,.3,.7),(.66,.68,.64),(.73,.75,.71)); st=n.ramp(n.noise(1,6,.62,(7,.55),w),.56,.80); c=n.mix(n.mul(st,.30),c,(.47,.45,.37)); lowz=n.ramp(q.outputs[2],-1.2,-.55,1,0); c=n.mix(n.mul(n.mul(lowz,n.ramp(n.noise(5,7,.7,(1,2),w),.42,.72)),.55),c,(.33,.32,.28)); c=n.mix(n.mul(n.ramp(n.img('spots',1.3,vec=w),.25,.8),.22),c,(.42,.41,.36)); a=n.ramp(n.ao(.05),.3,.9,1,0); c=n.mix(n.mul(a,.75),c,(.16,.155,.13)); 
    chip=n.ramp(n.noise(9,8,.72,(1,1),w),.695,.705); c=n.mix(chip,c,(.40,.385,.35)); n.bump(n.img('plaster_h',.7,vec=w),.0011); n.bump(n.img('conc_h',2.1,vec=w),.0035); n.bump(n.math('SUBTRACT',1.,chip),.0006); A('wall',n.end(c,n.add(.52,n.mul(n.noise(3,4,.6,(1,1),w),.2)),0.,Specular_IOR_Level=.4))
    n=N('ceil'); big=n.noise(1.,5,.6,(1,1),n.pos); A('ceil',n.end(n.mix(n.ramp(big,.3,.7),(.50,.50,.47),(.62,.62,.58)),.7))
    # grey floor paint: glossy, scuffed, dusty along the wall and under the table
    n=N('floor'); w=n.pos; q=n.n('SeparateXYZ'); n.l(w,q.inputs[0]); big=n.noise(.9,6,.62,(1,1),w); c=n.mix(n.ramp(big,.3,.72),(.30,.335,.315),(.34,.375,.35)); c=n.mix(n.mul(n.ramp(n.noise(4,8,.72,(1,1),w),.58,.80),.22),c,(.22,.235,.215)); c=n.mix(n.mul(n.ramp(n.img('spots',1.7,vec=w),.2,.8),.12),c,(.42,.43,.40)); dy=n.ramp(q.outputs[1],-1.1,.35,1,0); du=n.mul(dy,n.ramp(n.noise(6,7,.7,(1,1),w),.35,.7,.25,.75)); c=n.mix(n.mul(du,.35),c,(.42,.40,.35)); sc=n.ramp(n.noise(1,5,.7,(1.4,34),w),.66,.70); c=n.mix(n.mul(sc,.10),c,(.16,.16,.15)); a=n.ramp(n.ao(.06),.3,.9,1,0); c=n.mix(n.mul(a,.6),c,(.10,.10,.09))
    r=n.add(n.add(.15,n.mul(n.ramp(n.noise(5,7,.7,(1,1),w),.3,.75),.13)),n.add(n.mul(du,.25),n.mul(n.img('smear',.9,vec=w),.10)),True); n.bump(n.img('floor_h',1.6,vec=w),.0006); n.bump(n.noise(2.2,3,.5,(1,1),w),.0016); A('floor',n.end(c,r,0.))
    n=N('lamp'); e=n.n('Emission'); e.inputs[0].default_value=(.90,1.,.90,1); e.inputs[1].default_value=15; n.l(e.outputs[0],n.out.inputs[0]); A('lamp',n.m)
    return M
