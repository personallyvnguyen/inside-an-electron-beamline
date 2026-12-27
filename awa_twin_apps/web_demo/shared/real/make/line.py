"""line.py: the whole drive line, 17.8 m, cut open and closed again, in its bunker -> line.npz. Places: index.json.
After photographs: gun, SolBF, L1, SolL1, the crosses, valves, table, room (2012); tanks under half sheets, end of the line, pier, stripes (2013).
OURS: SolM's housing, steering magnets, quadrupoles (only a drawing shows them, red), what lies between 14.5 and 16 m, everything under the table.
Insides: cavity cells IPAC10 THPD016 table 1; gun cells after its field map; coils' windings and all wall thicknesses are ours."""
import numpy as np, sys, re, json
import saw; from saw import *
SRC=open(__file__.replace('line.py','stretch.py')).read(); H=SRC[SRC.index('j=lambda'):SRC.index('# ---------- table')]
b=Saw(); R=np.random.default_rng(11); FL=-1.2; TB=-.272; WALL=-1.15; CEIL=1.38; EL={}
exec(H); exec(SRC[SRC.index('# ---------- the beam pipe and its'):SRC.index("b.name('beam pipe'); gatevalve(3.185)")])
END=17.7927
def el(n): b.name('E:'+n)
def rest(n='line'): b.name(n)
tilt=lambda a=.35:rot('z',j(a))@rot('x',j(a*.4))
def rect(x0,x1,r0,r1): return [(x0,r0),(x1,r0),(x1,r1),(x0,r1)]
# ---------- pipe, flanges, bellows, all with walls
def tube_(x0,x1,ro=.0268,ri=None,mat='steel'): b.solid(rect(x0,x1,ri or ro-.0021,ro),mat,'steel_cut',seg=64,c=0)
def near(a,lim=6): a=(a+180)%360-180; return min(abs(a-A0),abs(a-A1))<lim
def flange(x,od=.1135,ri=.0268,t=.0175,bolts=True,pair=True):
    ro=od/2; rb=ro-.0085; nb=max(6,int(round(od*np.pi/.0235/2))*2)
    for sg in ((-1,1) if pair else (1,)): b.solid(sorted([(x+sg*.0009,ri),(x+sg*(t+.0009),ri)])+sorted([(x+sg*.0009,ro),(x+sg*(t+.0009),ro)],reverse=True),'steel','steel_cut',seg=72,c=.0011)
    b.rev([(-.0012,ro-.004),(.0012,ro-.004)],'gasket',tr(x),64,c=0); a0=R.random()*20
    for k in range(nb if bolts else 0):
        a=a0+360*k/nb
        if near(a,7*.0567/ro): continue
        M=tr(x)@rot('x',a)@tr(0,rb,0); b.hexbolt(M@tr(t),.0072,.005,'bolt',False,8); b.hexbolt(M@rot('z',180)@tr(t),.0072,.005,'bolt',False,8)
def bellow(x0,x1,ri=.0275,ro=.0405,t=.0009):
    n=max(4,int((x1-x0)/.0062)); up=[];w=(x1-x0)/n
    for k in range(n): u=x0+w*k; up+=[(u,ri),(u+w*.28,ri),(u+w*.5-.0006,ro),(u+w*.5+.0006,ro),(u+w*.72,ri)]
    up.append((x1,ri)); b.rev([(p,q+t,.0006) for p,q in up],'steel',I,64,c=.0006,split=False); b.rev([(p,q,.0006) for p,q in up][::-1],'steel',I,48,c=.0006,split=False)
    for (p,q),(r,s) in zip(up,up[1:]): b.rects([(p,r,min(q,s),max(q,s)+t)],'steel_cut') if q==s else b.section([(p,q),(r,s),(r,s+t),(p,q+t)],'steel_cut')
def foot(x,w=.05,top=-.03,z=TB):
    b.box(x,0,(top+z)/2,w*.6,.05,top-z,'milled'); b.box(x,0,z+.007,w*1.6,.2,.014,'milled')
    for y in (-.08,.08): b.hexbolt(ZP(x,y,z+.014),.0095,.008,'zinc')
# ---------- gate valve: housing and drive, the housing cut up to z = 0.19
def valve(x):
    b.start(); m=b.mark; gatevalve(x); T=I
    for s0,s1 in ((-.033,.033),): b.section([(x+s0,.0255),(x+s1,.0255),(x+s1,.19),(x+s0,.19)],'milled',0,(A1,A1)) if 0 else None
    r=np.radians(A0); 
    # sections of the housing, with the slot the gate slides in
    for a_,rr in ((A1,.19),(A0,.088/np.cos(r))):
        p=[(x-.033,.0265,x-.007,rr),(x+.007,.0265,x+.033,rr)]
        ang=np.radians(a_); n=np.array([0,np.sin(ang),-np.cos(ang)])*(1 if a_==A1 else -1)
        for q0,r0,q1,r1 in p:
            P=np.array([(q,s*np.cos(ang),s*np.sin(ang)) for q,s in ((q0,r0),(q1,r0),(q1,r1),(q0,r1))]); f=np.array([(0,1,2),(0,2,3)]); f=f if np.cross(P[1]-P[0],P[2]-P[0])@n>0 else f[:,[0,2,1]]; b.put(P,np.tile(n,(4,1)),f,np.array([(q0,r0),(q1,r0),(q1,r1),(q0,r1)])-(q0,r0),'milled_cut'); b.p[-1]['sec']=1
    b.rev([(-.033,.0265),(-.007,.0265)][::-1],'steel',tr(x),48,c=0); b.rev([(.007,.0265),(.033,.0265)][::-1],'steel',tr(x),48,c=0); b.rod(.055,.19,.036,'steel',ZP(x,0,0),32) if 0 else b.box(x,0,.115,.009,.09,.13,'steel')
    b.solid(rect(x-.055,x-.033,.0265,.0762),'steel','steel_cut'); b.solid(rect(x+.033,x+.055,.0265,.0762),'steel','steel_cut'); b.end(zmax=.19)
# ---------- six-way cross with the screen's drive or a laser port
def crossx(x,kind,name=None):
    el(name) if name else rest('cross'); b.start(); cross(x,'laser' if kind=='laser' else 'yag')
    for s0,s1 in ((x-.10,x-.034),(x+.034,x+.10)): b.solid(rect(s0,s1,.0296,.0318),'steel','steel_cut',c=0)
    r=.0665/np.cos(np.radians(A0)); b.rects([(x-.062,x+.062,.0605/np.cos(np.radians(A0)),.0725/np.cos(np.radians(A0)))],'milled_cut',0,(A0,A0)); b.end(zmax=.098)
    if name: wires(name,x,(-.03,.43),'signal',n=3)
    # inside of the upright tube, dark steel
    b.rev([(-.125,.0296),(.12,.0296)][::-1],'steel',ZP(x,0,0),48,c=0); pass
# ---------- steering magnet: a square iron frame with flat coils
def steer(x,w,name):
    el(name); b.start(); h=.071; t=.012
    for y,z,p,q in ((0,h,2*h+t,t),(0,-h,2*h+t,t),(h,0,t,2*h-t),(-h,0,t,2*h-t)): b.box(x,y,z,w,p,q,'iron')
    for sg in (-1,1): b.box(x,0,sg*(h-.014),w+.014,.10,.013,'coil',c=.005); b.box(x,sg*(h-.014),0,w+.014,.013,.084,'coil',c=.005)
    k=1/np.cos(np.radians(A0)); b.rects([(x-w/2,x+w/2,h-t/2,h+t/2)],'iron_cut',0,(A1,A1)); b.rects([(x-w/2,x+w/2,(h-t/2)*k,(h+t/2)*k)],'iron_cut',0,(A0,A0)); b.rects([(x-w/2-.006+.006*i,x-w/2-.0012+.006*i,h-.02,h-.0085) for i in range(int((w+.012)/.006))],'copper_cut',0,(A1,A1)); b.end()
    wires(name,x,(-h-.01,.03),'coil'); b.box(x,0,(-h+TB)/2-.003,.03,.05,-h-TB-.006,'milled'); b.box(x,0,TB+.006,.08,.16,.012,'milled')
    for k,m in ((0,'cable_red'),(.012,'cable')): b.tube([(x+k,-h,.03),(x+k-.02,-h-.05,.07),(x-.04+k,-.22,.02+j(.03)),(x-.05+k,-.42,-.2),(x-.05+k,-.5,-.42)],.0032,m,7,.03)
# ---------- drum solenoid: iron shell, sixteen layers of square copper tube
def drum(x,name,w=.103,RO=.186,ri=.047,paint='blue',r0=.056,feet=True):
    el(name); b.start(); t=.013; b.solid(rect(-w,w,RO-t,RO),paint,'iron_cut',x,144,.0014)
    for sg in (-1,1): b.solid(rect(*sorted((sg*w,sg*(w-t))),ri,RO-.0004),paint,'iron_cut',x,144,.0014)
    b.solid(rect(-w+t,w-t,ri,ri+.004),'steel','steel_cut',x,64,0); W=2*(w-t)-.006; nl=int(W/.0104); rows=int((RO-t-r0-.004)/.0104); p=W/nl
    b.rects([(-W/2+p*i+.0006,-W/2+p*(i+1)-.0006,r0+.0104*k+.0006,r0+.0104*(k+1)-.0006) for i in range(nl) for k in range(rows)],'copper_cut',x)
    b.rects([(-w+t,w-t,ri+.004,RO-t)],'epoxy',x,(A0-.15,A1+.15)); b.rects([(-W/2+p*(i+.5)-.0019,-W/2+p*(i+.5)+.0019,r0+.0104*(k+.5)-.0019,r0+.0104*(k+.5)+.0019) for i in range(nl) for k in range(rows)],'bore',x,(A0+.1,A1-.1))
    for a in np.arange(8)*45+22.5:
        if near(a,6): continue
        for sg in (1,-1): b.socket(AX(x,0,0)@(I if sg>0 else rot('z',180))@rot('x',a)@tr(w,RO-.021,0),.0075,paint,12)
    if paint=='blue':
        for y,z in ((.095,.1),(-.035,.125)):
            T=frame((x+w,y,z),(1,0,0)); b.rod(0,.006,.02,'zinc',T,24); b.rod(.006,.024,.0125,'zinc',T,20); b.hexbolt(T@tr(.024),.011,.009,'zinc',False)
            b.tube([(x+w+u,y+v,z+q) for u,v,q in ((.015,-.012,.004),(.02,-.019,-.03),(.018,-.015,-.062),(.018,0,-.07),(.018,.015,-.062),(.02,.019,-.03),(.015,.012,.004))],.0036,'zinc',8,.012)
    b.end()
    wires(name,x-.03,(-.1,RO*.86),'power') if name!='SolBF' or x>0 else None
    if feet:
        b.box(x,.0,TB+.005,.27,.34,.008,'milled',c=.002); b.box(x,0,-.2,.19,.2,.10,paint)
        for y in (-.13,.13):
            b.box(x,y*1.12,-.226,.235,.007,.085,'milled')
            for u in (-.09,.09): b.hexbolt(OUTX(x+u,y*1.12+.0035,-.20),.009,.007,'zinc')
        for k,m in enumerate(('cable','cable','hose_green','hose_red')): b.tube([(x-.06+.04*k,-.1,RO*.86),(x-.06+.04*k,-.17,RO+.05),(x-.05+.03*k+j(.02),-.32,RO+.02+j(.03)),(x-.03+.03*k,-.5,-.05),(x-.03+.02*k,-.62,-.45),(x-.1,-.7,-.9)],(.0085,.0085,.006,.006)[k],m,9,.04)
# ---------- quadrupole (red: the only drawing), the quarter towards the aisle comes off
def quad(x,length,name):
    el(name); h=max(.03,length/2-.014); a,root,w=.027,.124,.021; b.start(); s=.7071
    b.solid(rect(-h,h,.1245,.158),'ring','iron_cut',x,112,.0016,(0,90))   # a bare steel ring, as on the photographs of 2017
    for q in range(4): b.box(x,0,.1185,2*h*.7,.05,.012,'milled',AX(0,0,0)@rot('x',90*q),c=.002); b.box(x+h+.004,0,.114,.006,.034,.02,'cable_blue',rot('x',90*q),c=.001)
    face=[(p,float(np.hypot(a,p))) for p in np.linspace(-w-.004,w+.004,13)]; sh=face[-1][1]+.007
    for q in range(4):
        T=AX(x,0,0)@rot('x',45+90*q-90); b.extr([*face,(w,sh),(w,root+.001),(-w,root+.001),(-w,sh)],-h-.006,h+.006,'iron_cut',T,c=.001)
        v=.049; e=h+.024; z1=root-.004; z0=.052      # coils cast in cream resin, round at the corners, wider outside
        for sg in (-1,1): b.extr([(sg*(w+.001),z0,.004),(sg*.031,z0-.001,.006),(sg*v,z0+.030,.008),(sg*.057,z1-.016,.01),(sg*.047,z1,.008),(sg*(w+.001),z1,.004)][::sg],-e+.012,e-.012,'cream',T,c=.004); b.box(sg*(h+.014),0,(z0+z1)/2+.006,.021,.086,z1-z0-.012,'cream',T,c=.009)
    b.end((0,90))
    wires(name,x-.01,(-.12,.12),'power'); b.box(x,0,(-.160+TB)/2-.004,2*h*.8,.24,-.160-TB-.008,'milled'); [b.box(x,q*.105,-.165,2*h*.9,.03,.11,'milled',c=.003) for q in (-1,1)]; b.box(x+h+.012,.13,-.215,.012,.07,.03,'black_an',c=.002); [b.tube([(x+h+.02,.11+.011*q,-.21),(x+h+.05,.12+.011*q,-.13+j(.02)),(x+h+.03,.09,-.09+.02*q)],.0022,['cable_white','cable_red'][q%2],6,.03) for q in range(5)] ; b.box(x,0,TB+.006,2*h+.05,.32,.012,'milled'); b.box(x,.152,-.035,.04,.001,.02,'label_white',c=.0002) if 0 else None
    for k,m in ((0,'cable_white'),(.014,'cable_white')): b.tube([(x+k-.01,-.1,.12),(x+k-.01,-.16,.2),(x-.03+k,-.34,.12+j(.04)),(x-.04+k,-.52,-.2),(x-.04+k,-.6,-.6)],.0045,m,8,.04)
# ---------- accelerating tank
def tip(x,ri,t,a0=180,a1=0,n=9): return [(x+t/2*np.cos(u),ri+t/2-t/2*np.sin(u)) for u in np.radians(np.linspace(a0,a1,n))]
def tank(xm,name,cover,h=.4617):
    el(name); cell,iris,th,rad,n=.115305,.046,.032755,.0975,7; wl=n*cell/2; Rc=.1185; inn=[(-h,.034),(-wl-th/2-.02,.034),(-wl-th/2,iris+th/2)]+tip(-wl,iris,th,180,0)[1:]
    for k in range(n):
        p,q=-wl+k*cell+th/2,-wl+(k+1)*cell-th/2; o=.012; inn+=[(p,rad-o),(p+o*.3,rad-o*.3),(p+o,rad),(q-o,rad),(q-o*.3,rad-o*.3),(q,rad-o)]+tip(-wl+(k+1)*cell,iris,th)
    inn+=[(wl+th/2+.02,.034),(h,.034)]; outr=[(h,.045),(h-.012,.045),(h-.012,.058),(.438,.058),(.438,Rc+.013),(.426,Rc+.013),(.426,Rc),(-.426,Rc),(-.426,Rc+.013),(-.438,Rc+.013),(-.438,.058),(-h+.012,.058),(-h+.012,.045),(-h,.045)]
    b.start(); b.rev([(p,q,0) for p,q in inn][::-1],'copper_in',tr(xm),96,c=0); b.rev(outr[::-1],'copper',tr(xm),112,c=.0012); b.section(inn+outr,'copper_cut',xm)
    for k in range(1,n): q=-wl+k*cell; b.rev([(q-.0016,Rc+.0001),(q,Rc+.0009),(q+.0016,Rc+.0001)],'braze',tr(xm),96,c=.0003)
    for a in range(0,360,45):
        if near(a+10,4): continue
        T=AX(xm,0,0)@rot('x',a+10); b.tube([T[:3,:3]@np.array([u,Rc+.008,0])+T[:3,3] for u in (-.40,-.2,0,.2,.40)],.0065,'copper',8,.2)
    for k in range(n):       # tuning studs
        for a in (62,150,242,330):
            if near(a,5): continue
            b.rod(Rc-.002,Rc+.012,.0075,'copper',AX(xm-wl+(k+.5)*cell,0,0)@rot('x',a)@rot('z',90),12)
    a0,a1=cover; Rs=.166; n1=max(60,int((a1-a0)*.42)); a=np.radians(np.linspace(a0,a1,n1)); u=np.linspace(xm-.44,xm+.37,34); A,U=np.meshgrid(a,u,indexing='ij'); f1,f2=R.uniform(0,6,2)
    wob=.0018*np.sin(5*A+3*U+f1)+.0014*np.sin(11*A-9*U+f2)+.0012*np.sin(2*A+14*U)+.0035*np.exp(-((A-a[0])/.12)**2); r=Rs+wob; P=np.stack([U,r*np.cos(A),r*np.sin(A)],-1); N=np.cross(np.gradient(P,axis=0),np.gradient(P,axis=1)); N/=np.linalg.norm(N,axis=-1,keepdims=True); N*=np.sign(N[...,1]*np.cos(A)+N[...,2]*np.sin(A))[...,None]
    b.grid(P,N,(a-a[0])*Rs,u-u[0],'sheet'); Q=P.copy(); Q[...,1]-=.0012*np.cos(A);Q[...,2]-=.0012*np.sin(A); b.grid(Q,-N,(a-a[0])*Rs,u-u[0],'sheet_in'); b.rects([(xm-.44,xm+.37,Rs-.0012,Rs+.0003)],'milled_cut',0,(A1,A1))
    if a0<A0: b.rects([(xm-.44,xm+.37,Rs-.0012,Rs+.0003)],'milled_cut',0,(A0,A0))
    b.end(); flange(xm+h-.003); flange(xm-h+.010) if name!='L1' else None
    for u0 in (.17+j(.02),-.14,-.33+j(.02)):
        for y in (-.075,.075): b.box(xm+u0,y,(-.12+TB)/2-.004,.036,.028,-.12-TB+.03,'milled',c=.002); b.box(xm+u0,y+np.sign(y)*.02,TB+.005,.045,.07,.01,'milled'); b.hexbolt(ZP(xm+u0,y+np.sign(y)*.038,TB+.01),.008,.006)
    # water: brass fittings and hoses that leave below and behind
    for k in range(7):
        a=np.radians((205,222,240,258,275,232,250)[k]); X=xm-.36+.11*k+j(.02); e=np.array([0,np.cos(a),np.sin(a)]); p=np.array([X,0,0])+e*Rc; q=p+e*.045; m='hose_red' if k%2 else 'hose_green'; b.rod(0,.03,.008,'brass',frame(p,e),12); b.hexbolt(frame(p+e*.02,e),.012,.012,'brass',False,8)
        b.tube([p+e*.03,q+[.02,0,-.02],[X+.05+j(.03),-.17-.02*(k%3),-.29],[X+.08+j(.04),-.24+j(.05),-.55],[X+j(.1),-.42,-.86+j(.05)]],.0085,m,9,.035)
def guide(xm):
    rest('waveguide'); s=SRC[SRC.index('wx,wy=xm-.02'):SRC.index('# ---------- pump stack')]; exec(s,{**globals(),'xm':xm})
# ---------- pump tee: an upright port with gauges, or an ion pump below
def tee(x,up=True):
    rest('pump'); b.start(); tube_(x-.075,x+.075,.0318,.0296); b.end(zmax=.08); flange_s(x-.085); flange_s(x+.085); Z=ZP(x,0,0) if up else frame((x,0,0),(0,0,-1))
    b.rod(.02,.10,.0318,'steel',Z,40,caps=(0,0)); b.cf(Z@tr(.118),.1135,.032)
    if up: b.rod(.13,.24,.0318,'steel',Z,40,caps=(0,0)); b.cf(Z@tr(.25),.1135,.032); b.rod(.268,.5,.0285,'steel',Z,40); b.cf(Z@tr(.51),.1135,.032); b.rod(.52,.60,.04,'black_an',Z,32); b.rod(.03,.075,.0175,'steel',frame((x,0,.19),(.3,1,0)),24); b.cf(frame((x,0,.19),(.3,1,0))@tr(.085),.0695,.017,.0127); b.rod(.1,.14,.012,'black_an',frame((x,0,.19),(.3,1,0)),20)
    else: b.rod(.13,.42,.0318,'steel',Z,40); ion(x)
def ion(x,y=.02):
    b.box(x,y,-.62,.30,.26,.23,'pump',c=.004); b.rod(-.50,-.40,.05,'steel',ZP(x,y,0),40); b.cf(ZP(x,y,-.40),.152,.05,.02); b.box(x,y,-.755,.34,.72,.03,'milled'); b.box(x+.03,y+.1305,-.66,.07,.001,.035,'label_white',c=.0002); b.tube([(x+.1,y-.13,-.6),(x+.12,y-.25,-.7),(x+.05,-.4,-1.0),(x-.4,-.42,-1.17)],.006,'cable_red',8)
def flange_s(x,**k): b.start(); flange(x,**k); b.end()
def seg(x0,x1,ro=.0268,ri=None): b.start(); tube_(x0,x1,ro,ri); b.end()
def bel(x0,x1): b.start(); bellow(x0+.018,x1-.018); b.end(); flange_s(x0); flange_s(x1)
def foil(x0,x1,r):   # household foil, wrapped round a joint while it was baked out
    n,m=64,int((x1-x0)/.006); a=np.linspace(0,2*np.pi,n+1); u=np.linspace(x0,x1,m+1); g=R.normal(0,1,(n,m+1)); g=np.r_[g,g[:1]]; h=R.normal(0,1,(n//4+1,m//4+2)); h[-1]=h[0]; from_=lambda z:np.array([[z[min(int(i*len(z)/(n+1)),len(z)-1),min(int(k*z.shape[1]/(m+1)),z.shape[1]-1)] for k in range(m+1)] for i in range(n+1)]); d=.0032*g+.006*from_(h); d[-1]=d[0]; rr=r+d-.012*np.exp(-((np.linspace(0,1,m+1)-.5)/.55)**8*-0)*0; rr[:,[0,-1]]*=.86; P=np.stack([np.tile(u,(n+1,1)),rr*np.cos(a)[:,None],rr*np.sin(a)[:,None]],-1); N=-np.cross(np.gradient(P,axis=0),np.gradient(P,axis=1)); N/=np.linalg.norm(N,axis=-1,keepdims=True); s=np.sign(N[...,1]*np.cos(a)[:,None]+N[...,2]*np.sin(a)[:,None]); N*=s[...,None]; b.grid(P,N,a*r,u-u[0],'foil')
# ---------- a magnet's own wires: down or up from it, behind the line into the tray on the wall, along it, over the ceiling and into its supply (the way is ours)
WIRES={}
RACKS=[(-2.6,.57),(7.7,.62),(8.32,.62),(18.8,.52)]
def wires(name,x,start,kind,rack=None,n=2):
    keep=b.part; b.name('W:'+name); i=rack if rack is not None else int(np.argmin([abs(x-r[0]) for r in RACKS])); rx,rz=RACKS[i]; lane=len(WIRES); r,cols_={'power':(.0085,['cable_red','cable']),'coil':(.0045,['cable_red','cable']),'signal':(.0032,['cable','cable_blue','cable_yellow'])}[kind]; yt=-.98-.11+.011*(lane%20); zt=1.075+.013*(lane%5)+.004
    for k in range(n):
        o=.013*k+j(.003); y0,z0=start; p=[(x+o,y0,z0),(x+o+j(.02),y0-.10,z0+.05),(x+o+j(.04),-.52+j(.03),.30+j(.08)),(x+o+j(.05),-.80+j(.03),.80+j(.05)),(x+o+.05,yt,zt)]
        sg=1 if rx>x else -1; u=x+sg*.55
        while (rx-u)*sg>.35: p.append((u,yt+o+j(.006),zt+.006*k+j(.003))); u+=sg*.6
        p+=[(rx-sg*.12+o,yt+.05,zt+.01),(rx+o,-.55,1.215+.004*(lane%6)),(rx+o+.01*(lane%9)-.04,.4+j(.02),1.222+.004*(lane%6)),(rx+o+.01*(lane%9)-.04,1.5+j(.02),1.217+.004*(lane%6)),(rx+o+.012*(lane%9)-.05,2.45,1.20),(rx+o+.012*(lane%9)-.05,2.62+j(.03),1.02),(rx+o+.012*(lane%9)-.05,2.66+j(.03),rz)]
        if k==0: WIRES[name]=dict(way=[[round(float(v),3) for v in (q[0],q[2],-q[1])] for q in p],to=['A','B','C','D'][i],kind=kind)
        full=catmull(np.array(p,float),.05); 
        for c in range(0,len(full)-1,14): q=full[c:c+15]; b.tube(q,r+.0004*(k%2),cols_[k%len(cols_)],7,.05,smooth=False)
    b.part=keep
# =================== along the beam
el('Gun'); b.start(); x0=0.; wa=.0688; r_,ir,t_=.09,.028,.02; e=wa+.1153
inn=[(x0,.0165),(x0,r_-.012),(x0+.0036,r_-.0036),(x0+.012,r_),(wa-t_/2-.012,r_),(wa-t_/2-.0036,r_-.0036),(wa-t_/2,r_-.012)]+tip(wa,ir,t_)+[(wa+t_/2,r_-.012),(wa+t_/2+.0036,r_-.0036),(wa+t_/2+.012,r_),(e-.012,r_),(e-.0036,r_-.0036),(e,r_-.012),(e,ir+.012),(e+.0036,ir+.0036),(e+.012,ir),(.235,ir)]
out=[(.235,.036),(e+.02,.036),(e+.02,.118),(-.15,.118),(-.15,.0165)]
b.rev([(p,q,0) for p,q in inn][::-1],'copper_in',I,96,c=0); b.rev(out[::-1],'copper',I,96,c=.0015); b.section(inn+out,'copper_cut'); b.solid([(-.15,.0),(-.0001,.0),(-.0001,.0163),(-.15,.0163)],'copper_in','copper_cut',seg=48,c=.0006); b.rev([(.0002,.0),(.0002,.0155)][::-1],'cathode',I,48,c=0)
b.solid(rect(e+.02,e+.034,.0365,.075),'steel','steel_cut'); b.end()
for k in range(10): b.hexbolt(AX(e+.034,0,0)@rot('x',36*k+12)@tr(0,.064,0),.008,.006,'bolt') if not (-45<((36*k+12+180)%360-180)<95) else None
flange_s(-.165,od=.152,ri=.03,t=.02); b.rod(-.42,-.185,.032,'steel',seg=40); b.cf(AX(-.43,0,0),.1135,.03); b.rod(-.62,-.445,.02,'steel'); b.box(-.72,0,0,.16,.12,.12,'milled')
for q in (-.074,.074):
    drum(q,'SolBF',.048,.272,.1215,'turq',.142,False)
    for sg in (-1,1): b.plate([(sg*.09,-.271),(sg*.3,-.271),(sg*.3,-.09),(sg*.275,-.05),(sg*.262,-.115),(sg*.212,-.195),(sg*.12,-.2525)],.075,'milled',AX(q,0,0),c=.002)
drum(.3017,'SolM',.05,.16,.047,'turq',.056,False); b.box(.3017,0,-.215,.09,.24,.11,'milled')
for sg in (-1,1): b.plate([(sg*.04,-.27),(sg*.17,-.27),(sg*.17,-.05),(sg*.158,-.05),(sg*.13,-.12)],.1,'milled',AX(.3017,0,0))
rest(); seg(.235,.405); flange_s(.245,od=.0865,t=.0155); flange_s(.405); seg(.405,.53); tee(.605); seg(.68,.727); foil(.655,.70,.062) if 0 else None
steer(.7208,.0381,'DT1'); tank(1.187452,'L1',(-14,346)); guide(1.18745); steer(1.6543,.0381,'DT2')
rest(); seg(1.649,1.80); valve(1.835); seg(1.87,1.95); seg(1.95,2.33,.045,.0425); b.start(); b.solid(rect(1.945,1.95,.0268,.045),'steel','steel_cut'); b.end(); drum(2.067052,'SolL1'); rest(); flange_s(2.327,od=.13,ri=.045); seg(2.345,2.60-.1,.034); flange_s(2.437); flange_s(2.49)
crossx(2.60,'laser'); rest(); 
b.start(); 
for u,ro,w in ((2.872,.05,.018),(2.838,.0565,.03),(2.806,.0565,.022),(2.779,.050,.024),(2.748,.0565,.024)): b.solid(rect(u-w/2,u+w/2,.0268,ro),'steel','steel_cut',seg=72)
b.solid(rect(2.849,2.8555,.03,.0445),'ceramic','ceramic'); tube_(2.70,2.89,.0268); b.end(); flange_s(2.71); flange_s(2.89,bolts=True)
b.rod(0,.018,.0045,'brass',frame((2.838,.052,-.045),(0,1,-.8)),14); b.tube([(2.838,.07,-.06),(2.83,.12,-.08),(2.80,.14,-.12),(2.77,.10,-.2),(2.75,.0,-.255),(2.74,-.2,-.25)],.0028,'cable',7)
crossx(2.9901388,'yag','YAG1'); rest(); flange_s(3.103); valve(3.185); seg(3.22,3.392)
tank(3.854452,'L2',(-22,205)); guide(3.854); steer(4.32435,.0381,'DT3'); rest(); seg(4.316,4.40); flange_s(4.40); seg(4.40,4.75); drum(4.588002,'SolL2',.092); rest(); bel(4.76,4.88); seg(4.88,4.942)
tank(5.403852,'L3',(-18,202)); guide(5.4038); steer(5.8674,.0381,'DT4'); rest(); seg(5.866,5.95); tee(6.03,False); seg(6.10,6.193); crossx(6.29285,'yag','YAG2'); rest(); flange_s(6.405); seg(6.39,6.78); drum(6.62305,'SolL4',.092); rest(); bel(6.79,6.93); seg(6.93,7.06); steer(7.05485,.0381,'DT5')
tank(7.521704,'L4',(-26,200)); guide(7.5217); rest(); bel(8.005,8.115); valve(8.19); seg(8.222,8.3965); foil(8.27,8.385,.05)
tank(8.858252,'L5',(-20,204)); guide(8.858); rest(); seg(9.32,9.43); crossx(9.525,'yag','YAG3'); rest(); flange_s(9.637); seg(9.62,9.806); steer(9.81075,.0381,'DT6')
tank(10.267952,'L6',(-16,206)); guide(10.268); rest(); seg(10.73,10.83); valve(10.865); seg(10.9,10.95); tee(11.03); seg(11.1,11.28); steer(11.1633,.085852,'DT7'); crossx(11.37285,'yag','YAG4'); rest(); flange_s(11.485); bel(11.56,11.69); seg(11.47,11.56); seg(11.69,11.74)
b.start(); [b.solid(rect(u-w/2,u+w/2,.0268,ro),'steel','steel_cut') for u,ro,w in ((11.765,.0565,.024),(11.80,.05,.03),(11.835,.0565,.022))]; tube_(11.74,11.86); b.end(); seg(11.86,12.385); steer(12.0142,.085852,'DT8'); quad(12.2555,.1016,'DQ1'); rest(); flange_s(12.385); seg(12.385,12.62); quad(12.500102,.1016,'DQ2'); rest(); bel(12.64,12.75); seg(12.75,13.225); quad(12.88415,.1016,'DQ3'); steer(13.11275,.085852,'DT9'); rest(); flange_s(13.225); seg(13.225,13.46); steer(13.34135,.085852,'DT10'); rest(); flange_s(13.46); seg(13.46,14.6)
for n,x in (('DQ4',13.592302),('DQ5',13.8557),('DQ6',14.1097),('DQ7',14.38275)): quad(x,.168402,n)
rest(); flange_s(14.60); seg(14.6,14.68); tee(14.76,False); seg(14.84,14.92); valve(14.955); bel(15.04,15.17); seg(14.99,15.04); seg(15.17,15.34); crossx(15.44,'laser'); rest(); flange_s(15.55); seg(15.54,15.86); flange_s(15.86); seg(15.86,16.385); foil(15.80,15.93,.05); steer(16.14805,.085852,'DT12'); crossx(16.4846,'yag','YAG5'); rest(); seg(16.58,17.5); quad(16.70685,.1016,'DQ8'); rest(); flange_s(16.88); quad(17.0561,.1016,'DQ9'); steer(17.2085,.085852,'ET2'); quad(17.364202,.1016,'DQ10'); rest(); bel(17.50,17.63); seg(17.63,17.69); crossx(END,'yag','YAG7'); rest()
b.start(); T=AX(END+.112,0,0); b.solid(rect(END+.10,END+.118,.03,.0665),'steel','steel_cut'); b.solid(rect(END+.118,END+.136,.043,.0665),'steel','steel_cut'); [b.hexbolt(AX(END+.136,0,0)@rot('x',18*k+5)@tr(0,.058,0),.0072,.005,'bolt',False,8) for k in range(20) if not near(18*k+5,7)]; b.rev([(0,.044),(0,0)],'glass',AX(END+.129,0,0),40,c=0); b.end()
for x in (1.70,2.40,3.30,4.44,4.72,5.98,6.45,6.74,8.02,8.32,9.36,9.70,10.78,11.24,11.53,11.90,12.39,12.70,12.985,13.23,13.45,13.72,13.98,14.25,14.62,15.24,15.62,15.98,16.3,16.92,17.30): b.start() if 0 else None; foot(x,.045,-.026)
# ---------- water at the gun and the hanging cables (stretch.py)
s=SRC[SRC.index("b.name('water')"):SRC.index("# ---------- under the table")]; exec(s)
# ---------- tables, in frames that do not quite stand in line
rest('table')
TABS=[(-1.3,3.285),(3.315,7.62),(7.65,11.95),(11.98,15.60),(15.63,18.55)]
for k,(X0,X1) in enumerate(TABS):
    ry=.36; dz=(0,-.0025,.002,-.0015,.003)[k]; dy=(0,.004,-.006,.005,-.003)[k]; rz=TB-.09-.045+dz; low=-.93
    for y in (ry+dy,-ry+dy): prof(AX(X0,y,rz),X1-X0,caps=(1,1)); prof(AX(X0+.05,y,low+j(.004)),X1-X0-.1)
    n=int(round((X1-X0-.2)/.9)); legs=[X0+.12+(X1-X0-.24)*i/n+j(.03)*(0<i<n) for i in range(n+1)]
    for x in legs:
        for y in (ry+dy,-ry+dy):
            z1=rz-.045; prof(ZP(x,y,FL+.055)@rot('x',j(.25))@rot('y',j(.18)),z1-FL-.055); out_=j(.006); b.rod(0,.012,.036+out_*.3,'zinc',ZP(x+out_,y+j(.004),FL),32); b.rod(.012,.055,.008,'zinc',ZP(x,y,FL),10); b.hexbolt(ZP(x,y,FL+.022+R.random()*.014),.013,.011,'zinc',False)
            for sg in (-1,1):
                if X0+.1<x+sg*.13<X1 and R.random()>.08: gusset(AX(x+sg*.045,y,z1)@rot('z',0 if sg>0 else 180))
        prof(YP(x,-ry+.045,low),2*ry-.09); prof(YP(x,-ry+.045,rz),2*ry-.09); gusset(AX(x,ry+dy-.045,z1)@rot('z',-90))
    x=X0+.05
    while x<X1-.04:   # crossbeams where parts need them: uneven steps, uneven ends, a cap missing here and there
        ang=j(.45); y0=-.47+j(.011); prof(tr(x,y0,TB-.045+j(.0006))@rot('z',90+ang),.94+j(.004),caps=(R.random()>.1,R.random()>.06))
        for sg in (-1,1):
            if R.random()<.55 and X0+.06<x+sg*.12<X1-.06:
                T=AX(x+sg*.045,ry+dy,TB-.09)@rot('z',(0 if sg>0 else 180)+j(1.5)); b.box(.036,0,.003,.072,.07,.006,'cast',T); b.box(.003,0,.04,.006,.07,.068,'cast',T)
                for y in (-.032,.032): b.plate([(.006,.006),(.07,.006),(.07,.012),(.012,.072),(.006,.072)],.005,'cast',T@tr(0,y,0)@np.array([[0,1,0,0],[1,0,0,0],[0,0,1,0],[0,0,0,1.]]),c=.001)
                for y in (-.018,.018): tnut(T@ZP(.045,y,.006)); tnut(T@frame((.006,y,.045),(1,0,0)))
        x+=float(R.choice([.093,.17,.26,.33,.40]))
# ---------- what lies on, beside and under them (ours)
rest('under the table'); ion(1.02); 
for x,y,z,w,d,h,m in ((2.02,-.05,-.8,.36,.28,.17,'steelbox'),(.35,-.02,-.78,.4,.3,.22,'pump'),(-.45,.02,-.75,.42,.34,.26,'dark'),(4.5,0,-.80,.5,.36,.17,'steelbox'),(5.0,-.1,-.79,.3,.3,.19,'boxgrey'),(8.3,0,-.79,.42,.34,.2,'pump'),(9.6,-.05,-.8,.48,.36,.16,'rack'),(12.5,0,-.79,.44,.4,.19,'boxgrey'),(13.2,.05,-.8,.5,.36,.17,'steelbox'),(16.6,0,-.78,.42,.34,.22,'dark')):
    b.box(x,y,z,w,d,h,m,rot('z',0),c=.004); b.box(x+w*.2,y+d/2+.0008,z+h*.2,.07,.001,.03,'label_white',c=.0002)
    for i in range(3): b.rod(0,.02,.006,['black_an','red_plastic','brass'][i],YP(x-w*.3+.05*i,y+d/2,z-.02),10)
cols=['cable','cable','cable_blue','cable','cable_red','cable','hose_green','cable','cable']
for k in range(8):   # bundles that hang from beam to beam
    y=-.44-.03*(k%3)-j(.01); z0=-.52-.02*(k%4); pts=[(-1.2,y,z0)]+[(-1.2+.5*q,y+j(.02),z0-(.08+.07*R.random())*(q%2)) for q in range(1,39)]
    for i in range(0,len(pts)-1,3): b.tube(pts[i:i+4],.004+.0025*(k%3),cols[k],6,.07)
for k in range(26): x=.4+.68*k+j(.2); b.tube([(x,-.40,-.42),(x+.03,-.2,-.72+j(.05)),(x-.05+j(.05),0.05+j(.1),-.98+j(.05)),(x-.15,-.15+j(.2),-1.185),(x-.5,-.5,-1.192),(x-.9,-.8,-1.192)],.0045+.002*(k%3==0),cols[k%9],7,.05)
for k in range(34):
    x=.1+.53*k+j(.15); c=cols[(k*5)%9]; b.tube([(x,-.33+j(.1),TB+.01),(x+j(.1),-.50,TB+.02+j(.02)),(x+j(.12),-.66+j(.05),-.05+j(.1)),(x+j(.15),-.88,.45+j(.1)),(x+j(.1),-1.0,1.08)],.0035+.002*(k%4==0),c,7,.05)
    if k%3==0: b.box(x,-.66,-.05,.018,.02,.03,'label_white',c=.001)
for k in range(17):   # thin leads along the edge of the crossbeams, tied every so often
    x=.3+1.05*k; pts=[(x+.13*q,.405+j(.008),TB-.095-.02*(q%2)+j(.008)) for q in range(9)]; b.tube(pts,.003,cols[(k*7)%9],6,.05); b.tube([(p[0],p[1]+.006,p[2]-.006) for p in pts],.0024,cols[(k*4+1)%9],6,.05)
for q in RACKS:       # a tray over the ceiling to each supply
    for d_ in (-.12,.12): b.box(q[0]+d_,.85,1.225,.008,3.6,.05,'galv',c=.001)
    for y in np.arange(-.9,2.65,.25): b.box(q[0],float(y),1.203,.24,.025,.012,'galv',c=.001)
for x,c in ((4.95,'cable_red'),(12.2,'cable_blue'),(15.1,'cable')):   # a coil of spare cable on the beams
    for q in range(3): a=np.linspace(0,2*np.pi,15); b.tube(np.c_[x+(.09+.006*q)*np.cos(a),-.30+(.09+.005*q)*np.sin(a),TB+.008+.009*q+.004*np.sin(3*a)],.0045,c,7,.03)
b.box(15.72,.30,TB+.02,.16,.10,.035,'yellow',c=.004); b.rod(0,.19,.007,'zinc',frame((8.0,.33,TB+.008),(1,.2,0)),10); b.rod(-.02,.02,.017,'zinc',frame((8.0,.33,TB+.010),(0,0,1)),6)
# ---------- the bunker, from the script of the first stretch, made longer
XB=20.6; s=SRC[SRC.index('XA,XB=-6.2,5.4'):SRC.index('# aisle: a white')].replace('XA,XB=-6.2,5.4',"XA=-6.2").replace("3.6,5.4]","3.6,5.9,8.35,10.7,13.05,15.5,17.9,20.6]").replace("(0,.012,.0,-.035,.008,-.006)[k]","(0,.012,.0,-.035,.008,-.006,.01,-.004,.013,.002,-.008,.006)[k]").replace("range(10)","range(24)").replace("range(46)","range(120)").replace("R.uniform(-3.5,3.5)","R.uniform(-3.5,19)").replace("np.arange(-5.4,5.2,1.55)","np.arange(-5.4,20.,1.55)").replace("np.arange(-5.0,5.2,3.1)","np.arange(-5.0,20.,3.1)").replace("b.box(1.2,-.93,-1.0,4.6,.22,.36,'dark',c=.006); b.box(1.6,-.90,-.79,3.2,.10,.05,'cable',c=.01)","")
s=s.replace("for y0 in (-1.15,.45): sheet3","for y0 in (-1.15,.45,1.8): sheet3")
s=s.replace("[b.box(XA+1.16*(i+.5),y0+d,z0,1.158,.008,.07,'galv',c=.001) for i in range(24)]","[b.box(XA+1.16*(i+.5),y0+d,z0,1.158,.008,.07,'galv',c=.001) for i in range(23)]"); exec(s)
for q in (5.9,10.7,15.5): vpipe(q+.05,WALL+.075,.036); b.box(q+.05,WALL+.112,.66,.10,.006,.045,'yellow'); b.box(q+.55,WALL+.03,(FL+CEIL)/2,.041,.041,CEIL-FL,'galv')
for q in (12.35,17.25): b.box(q,WALL+.15,(FL+CEIL)/2,.45,.34,CEIL-FL,'wall',c=.008,skip='z- y- z+')   # piers
for q,w,h,m in ((5.0,.3,.42,'boxgrey'),(8.0,.24,.32,'boxgrey'),(11.4,.36,.5,'steelbox'),(14.3,.28,.36,'boxgrey'),(16.4,.3,.4,'boxgrey')):
    b.box(q,WALL+.085,.35+j(.1),w,.14,h,m,c=.004); b.rod(.5,CEIL,.0135,'galv',ZP(q-.05,WALL+.05,0),12); b.rod(-1.0,.2,.0135,'galv',ZP(q+.06,WALL+.05,0),12); b.box(q+.02,WALL+.1565,.42,.09,.001,.05,'label_white',c=.0002); b.rod(0,.02,.014,'red_plastic',YP(q+.08,WALL+.155,.27),16); b.box(q+w/2+.012,WALL+.1,.36,.02,.03,.09,'black_an')
for q in np.arange(-5.,20.,2.44): b.box(q,.95,CEIL-.112,.10,2.2,.004,'stripes') if 0 else None
# the stripe along the wall, the silver duct under the ceiling, and leads that hang from the trays (photographs of 2017)
for q in np.arange(-5.5,20.4,1.0): b.box(float(q)+.5,WALL+.02,.90,1.0,.004,.055,'stripes',c=.0005)
for q in np.arange(-3.,20.,2.0): b.rod(float(q),float(q)+1.99,.085,'sheet',AX(0,-.52,1.20),40,caps=(0,0)); b.ring(float(q)-.012,float(q)+.012,.085,.090,'galv',AX(0,-.52,1.20),40)
for k in range(46):
    x=.2+.385*k+j(.15); y=.28+j(.12); c=['cable','cable_white','cable','cable_blue','cable','cable_red','cable_white'][k%7]; e=(x+j(.5),float(R.choice([-.12,.0,-.3])),float(R.uniform(.12,.35))); sag=R.uniform(.0,.35); b.tube([(x,y,1.19),(x+.02,y+.03+j(.05),.95-sag*.5),((x+e[0])/2+j(.1),(y+e[1])/2+.05,.62-sag),(e[0]+j(.05),e[1]+.02,e[2]+.12),e],.003+.0017*(k%3==0),c,7,.05)
b.box(18.0,.95,1.12,.30,.03,.16,'green_sign',c=.003)
# aisle side: a grey rack, a bench, a cart, fire extinguisher
b.name('aisle')
for x,y,w,d,h,m in ((-2.6,2.7,.6,.7,1.75,'rack'),(3.5,2.75,1.3,.6,.82,'boxgrey'),(7.7,2.75,.6,.7,1.8,'rack'),(8.32,2.75,.6,.7,1.8,'steelbox'),(14.5,2.75,1.5,.6,.84,'steelbox'),(18.8,2.72,.6,.7,1.7,'rack')): b.box(x,y,FL+h/2+.02,w,d,h,m,c=.005); [b.box(x,y-d/2-.004,FL+.2+.21*k,w*.9,.008,.19,['boxgrey','dark','steelbox'][k%3],c=.002) for k in range(int((h-.2)/.21))]
b.rod(.1,.55,.08,'red_plastic',ZP(11.2,2.95,FL),32); b.rod(.55,.62,.025,'black_an',ZP(11.2,2.95,FL),16)
if __name__=='__main__':
    P=[p for p in b.p if len(p['F'])]; E=[-9,3.3,6.45,9.70,12.13,15.0,99]; mats=sorted({p['mat'] for p in P}); import os; os.makedirs('out',exist_ok=True); o=0; K={k:[] for k in 'VNFUMC'}; per=[]
    for k,p in enumerate(P):
        x=np.median(p['P'][:,0]); i=int(np.searchsorted(E,x))-1; per.append((p['part'],p['lid'],1 if p.get('fine') else 0,i,p['rnd'],mats.index(p['mat'])))
        K['V'].append(p['P']);K['N'].append(p['N']);K['F'].append(p['F']+o);K['U'].append(p['UV']);K['M'].append(np.full(len(p['F']),mats.index(p['mat'])));K['C'].append(np.full(len(p['F']),k)); o+=len(p['P'])
    per=np.array(per); t=np.array([len(p['F']) for p in P]); print('patches',len(P),'triangles',t.sum(),'by piece',[int(t[per[:,3]==i].sum()) for i in range(6)],'lid',int(t[per[:,1]==1].sum()),'fine',int(t[per[:,2]==1].sum())); print(len(mats),mats)
    json.dump(WIRES,open('out/wires.json','w')); np.savez('line.npz',**{k:np.concatenate(v) for k,v in K.items()},part=per[:,0].astype(int),lid=per[:,1].astype(int),fine=per[:,2].astype(int),piece=per[:,3].astype(int),rnd=per[:,4],mats=np.array(mats),names=np.array(b.names))
