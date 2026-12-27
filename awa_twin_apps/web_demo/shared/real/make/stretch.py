"""stretch.py: gun to YAG1 and the bunker round it, after the photographs in PHOTOS.md. Positions along the beam: index.json.
OURS (on no photograph): SolM's housing, DT1, DT2, everything behind the tank, the room beyond x < -0.6 in detail."""
import numpy as np, sys
from kit import *
b=Build(); R=np.random.default_rng(11); FL=-1.2; TB=-.272; WALL=-1.15; CEIL=1.38
j=lambda a:float(R.uniform(-a,a))
# ---------- 90 x 90 aluminium profile, two grooves a side, lying along local X from 0 to L
def prof(T,L,mat='alu',size=.09,ends=(1,1),caps=(0,0)):
    h=size/2; slots=[-.25,.25] if size>.06 else [0]; w=.0042; d=.0125; out=[]
    side=[]
    for t in slots: side+=[(t*size-w-.0016,0),(t*size-w,-.0016),(t*size-w,-d),(t*size+w,-d),(t*size+w,-.0016),(t*size+w+.0016,0)]
    for k in range(4):
        a=np.radians(90*k); c,s=np.cos(a),np.sin(a); q=[(-h,0,.003)]+[(u,v,.0002) for u,v in side]
        for p in q: u,v=p[0],-h-p[1]; out.append((u*c-v*s,u*s+v*c,p[2]))
    b.extr(out,0,L,mat,T,caps=(ends[0] and not caps[0],ends[1] and not caps[1]),capmat='alu_cut')
    for k,x in ((0,-.0035),(1,L+.0035)):
        if caps[k]: b.box(x,0,0,.007,size+.001,size+.001,'rubber',T,c=.002)
AX=lambda x,y,z:tr(x,y,z)
YP=lambda x,y,z:frame((x,y,z),(0,1,0)); ZP=lambda x,y,z:frame((x,y,z),(0,0,1))
def tnut(T): b.hexbolt(T,.0085,.0055,'zinc')
def gusset(T,s=.082,w=.076):
    """cast bracket in the corner of local -Z (down) and +X; its two plates carry two bolts each"""
    b.box(s/2,0,-.003,s,w,.006,'cast',T,c=.0015); b.box(.003,0,-s/2-.003,.006,w,s-.006,'cast',T,c=.0015)
    for y in (-w/2+.003,w/2-.003): b.plate([(.006,-.006),(s,-.006),(s,-.012),(.012,-s),(.006,-s)],.005,'cast',T@frame((0,y,0),(0,1,0),(0,0,1))@np.array([[1,0,0,0],[0,-1,0,0],[0,0,1,0],[0,0,0,1.]]) if 0 else T@tr(0,y,0)@np.array([[0,1,0,0],[1,0,0,0],[0,0,1,0],[0,0,0,1.]]),c=.001)
    for y in (-.02,.02): tnut(T@frame((s*.6,y,-.006),(0,0,-1))); tnut(T@frame((.006,y,-s*.62),(1,0,0)))
# ---------- table
b.name('table'); X0,X1=-1.3,3.285; ry=.36; rz=TB-.09-.045
for y in (ry,-ry): prof(AX(X0,y,rz),X1-X0,caps=(1,1))
low=-.93
for y in (ry,-ry): prof(AX(X0+.05,y,low),X1-X0-.1)
legs=[3.24,2.37,1.51,.65,-.2,-1.1]
for x in legs:
    for y in (ry,-ry):
        z1=rz-.045; prof(ZP(x,y,FL+.055),z1-FL-.055)
        b.rod(0,.012,.036,'zinc',ZP(x,y,FL)); b.rod(.012,.055,.008,'zinc',ZP(x,y,FL),12); b.hexbolt(ZP(x,y,FL+.028),.013,.011,'zinc',False)
        for sg in (-1,1):
            if X0+.1<x+sg*.13<X1: gusset(AX(x+sg*.045,y,z1)@rot('z',0 if sg>0 else 180))
        if y>0:
            for sg in (-1,1):
                if x+sg*.1<X1: gusset(AX(x+sg*.045,y,low-.045)@rot('z',0 if sg>0 else 180))
    prof(YP(x,-ry+.045,low),2*ry-.09); prof(YP(x,-ry+.045,rz),2*ry-.09)
    gusset(AX(x,ry-.045,z1)@rot('z',-90))
beams=[(3.24,1),(3.149,1),(2.93,1),(2.62,1),(2.18,1),(2.045,1),(1.50,1),(1.28,1),(.99,1),(.80,1),(.46,1),(.17,1),(-.13,1),(-.42,1),(-.8,1),(-1.1,1)]
for x,_ in beams:
    dy=j(.008); prof(YP(x,-.47+dy,TB-.045),.94,caps=(1,1))
    if x<3.3 or x>3.35:
        if abs(x-3.27)>.01: gusset(AX(x-.045,ry+.04+dy,TB-.09)@rot('z',180)@np.diag([1,1,-1,1.])) if 0 else None
    for sg in (-1,1):
        if (x,sg) in ((3.24,-1),(3.149,1),(3.24,1)): continue
        T=AX(x+sg*.045,ry-.0,TB-.09)@rot('z',0 if sg>0 else 180); b.box(.036,0,.003,.072,.07,.006,'cast',T); b.box(.003,0,.04,.006,.07,.068,'cast',T)
        for y in (-.032,.032): b.plate([(y0,z0) for y0,z0 in ((.006,.006),(.07,.006),(.07,.012),(.012,.072),(.006,.072))],.005,'cast',T@tr(0,y,0)@np.array([[0,1,0,0],[1,0,0,0],[0,0,1,0],[0,0,0,1.]]),c=.001)
        for y in (-.018,.018): tnut(T@ZP(.045,y,.006)); tnut(T@frame((.006,y,.045),(1,0,0)))
# ---------- the beam pipe and its flanges
BORE=.0254
def pipe(x0,x1,r=.0268,mat='steel'): b.rev([(x0,r),(x1,r)],mat,I,48,c=0)
def flg(x,od=.1135,ri=.027,t=.0175): b.cf(AX(x,0,0),od,ri,t)
def bellow(x0,x1,ri=.03,ro=.0415):
    n=int((x1-x0)/.0052); cs=[(x0,ri)]
    for k in range(n): u=x0+(x1-x0)*(k+.5)/n; cs+=[(u-.0014,ro,.0008),(u+.0014,ro,.0008),(u+.0026,ri,.0006)]
    b.rev(cs[:-1]+[(x1,ri)],'steel',I,64,c=.0006,split=False)
# ---------- pneumatic gate valve: tall milled housing, bonnet, glass-clear drive with a black head
def gatevalve(x,big=1,rot0=0):
    b.name('gate valve'); w=.066
    T=AX(x,0,0); b.box(0,0,.055,w,.176,.31,'milled',T,c=.004); b.box(0,0,.222,.098,.232,.024,'milled',T,c=.002); b.box(0,0,.2475,.098,.232,.025,'milled',T,c=.002)
    for sx in (-.04,.04):
        for y in np.linspace(-.1,.1,8): b.socket(T@frame((sx,y,.21),(0,0,-1)),.006,'bolt',12); b.hexbolt(T@ZP(sx,y,.26),.0065,.005,'bolt',False,12)
    b.rod(.26,.272,.052,'steel',ZP(x,0,0),48); b.rod(.272,.44,.0405,'chrome',ZP(x,0,0),64); b.rod(.438,.448,.047,'steel',ZP(x,0,0),48)
    b.rod(.448,.575,.047,'black_an',ZP(x,0,0),64,c=.004); b.rod(.575,.60,.017,'black_an',ZP(x,0,0),24)
    b.rev([(.60,0),(.60,.052),(.606,.062),(.622,.062),(.628,.052),(.628,0)],'black_an',ZP(x,0,0),64,c=.004)
    b.box(.0,.0408,.38,.03,.001,.016,'label_orange',T,c=.0002)
    b.box(.048,.075,-.03,.03,.028,.12,'milled',T,c=.002)
    for z in (-.065,.002): b.socket(T@frame((.063,.075,z),(1,0,0)),.008,'black_oxide')
    for sg in (-1,1):
        q=T@(I if sg>0 else rot('z',180)); b.rev([(w/2,.0762),(w/2+.02,.0762),(w/2+.02,.03)],'steel',q,72,c=.0015); 
    # the plate it stands on, four studs with nuts
    b.box(0,0,-.116,.052,.15,.036,'milled',T,c=.002); b.box(0,0,-.146,.135,.25,.019,'milled',T,c=.002); b.box(0,0,TB+.0125,.17,.29,.02,'milled',T,c=.002)
    for sx in (-.052,.052):
        for y in (-.105,.105):
            M=ZP(x+sx,y,TB+.02); b.stud(M,0,.165,.0125,'black_oxide'); 
            for z in (.012,.092,.122): b.hexbolt(M@tr(z),.0125,.010,'zinc',True)
# ---------- six-way cross on a milled bracket
def cross(x,kind):
    b.name('cross'); T=AX(x,0,0)
    b.rod(-.092,.092,.0318,'steel',T,64,caps=(0,0)); b.rod(-.10,.075,.041,'steel',YP(x,0,0),64,caps=(0,0)); b.rod(-.125,.12,.0318,'steel',ZP(x,0,0),64,caps=(0,0))
    for z in (0,): b.rev([(-.05,0),(-.05,.036),(-.036,.05),(.036,.05),(.05,.036),(.05,0)],'steel',T,64,c=.012)
    b.viewport(YP(x,.0925,0)); b.cf(YP(x,-.10,0),.133,.041)
    b.cf(ZP(x,0,.115),.133 if kind=='yag' else .165,.032,.0175 if kind=='yag' else .02); b.cf(ZP(x,0,-.128),.1135,.032)
    b.rod(-.20,-.145,.03,'steel',ZP(x,0,0),48); b.cf(ZP(x,0,-.186),.0695,.018,.0127)
    # bracket: plate with cut corners in front, and its foot
    q=.0635
    b.plate([(-.085,-.215),(.085,-.215),(.085,.03),(.05,.066),(-.05,.066),(-.085,.03)] if 0 else [(-.215,-.062),(-.215,.062),(-.06,.062),(-.045,.079),(.045,.079),(.072,.052),(.072,-.052),(.045,-.079),(-.045,-.079),(-.06,-.062)],.0127,'milled',OUTX(x,.066,0)@rot('x',0)@np.array([[1,0,0,0],[0,0,1,0],[0,1,0,0],[0,0,0,1.]]) if 0 else np.array([[0,0,1,x],[1,0,0,.066],[0,1,0,0],[0,0,0,1.]]),c=.0015)
    b.box(x,.0,-.2335,.20,.24,.016,'milled',c=.002); b.box(x,.02,TB+.009,.23,.30,.016,'milled',c=.002)
    for sx in (-.075,.075):
        for y in (-.095,.103):
            M=ZP(x+sx,y,TB+.015); b.stud(M,0,.085,.0105,'zinc'); 
            for z in (.0,.036): b.hexbolt(M@tr(z),.0105,.009,'zinc')
    if kind=='yag':
        # stack of flanges and the slim black drive of the screen
        Z=ZP(x,0,0); b.rod(.132,.165,.05,'steel',Z,64); b.cf(Z@tr(.176),.0865,.02,.0155); b.rod(.19,.206,.030,'steel',Z,40); b.rod(.206,.222,.021,'black_an',Z,32)
        b.box(.0,0,.30,.033,.036,.155,'black_an',T,c=.003); b.rev([(.375,0),(.375,.0235),(.505,.0235),(.505,0)],'black_an',Z,40,c=.002)
        b.box(.0,.0186,.32,.012,.001,.03,'label_white',T,c=.0002); b.tube([(x-.0,-.02,.47),(x-.02,-.06,.52),(x-.05,-.16,.47),(x-.06,-.3,.2),(x-.05,-.42,-.1),(x-.02,-.5,-.3)],.0032,'cable',8)
        for a in (0,90,180,270): b.socket(Z@rot('x',a)@tr(.505,.015,0),.004)
    else:
        b.rod(.135,.147,.076,'steel',ZP(x,0,0),64); pass
b.name('beam pipe'); gatevalve(3.185); cross(2.9901,'yag'); cross(2.60,'laser'); flg(3.103)
b.name('beam pipe'); b.viewport(AX(3.2375,0,0)); 
# current transformers between the crosses, a red mark on one
b.name('current monitor'); x=2.795
flg(2.895); 
for u,ro,w in ((2.872,.05,.018),(2.838,.0565,.03),(2.806,.0565,.022),(2.779,.050,.024),(2.748,.0565,.024)): b.ring(u-w/2,u+w/2,.0265,ro,'steel',seg=72)
b.ring(2.849,2.8555,.03,.0445,'ceramic'); pipe(2.70,2.88,.033); flg(2.71)
b.rev([(0,.004),(.012,.004),(.014,0)],'red_plastic',YP(2.79,.049,.0),16); b.rod(0,.018,.0045,'brass',frame((2.838,.052,.02),(0,1,.35)),14); b.tube([(2.838,.07,.027),(2.83,.12,.03),(2.80,.14,-.06),(2.77,.10,-.2),(2.75,.0,-.255),(2.74,-.2,-.25)],.0028,'cable',8)
b.name('beam pipe'); flg(2.49); pipe(2.28,2.50,.034); flg(2.437); b.rod(2.335,2.42,.0375,'steel',seg=64,caps=(0,0)); flg(2.327); pipe(1.95,2.33,.045)
# ---------- SolL1: bright-blue drum, face plate with bolts and two shackles
b.name('SolL1'); x=2.067; RO=.186
b.rev([(-.098,.047),(-.098,.05),(-.103,.055),(-.103,RO-.004),(-.099,RO),(.099,RO),(.103,RO-.004),(.103,.055),(.098,.05),(.098,.047),(-.098,.047)],'blue',AX(x,0,0),144,c=.0014)
for a in np.arange(8)*45+22.5:
    for sg in (1,-1): b.socket(AX(x,0,0)@(I if sg>0 else rot('z',180))@rot('x',a)@tr(.103,.165,0),.0075,'blue',14)
for y,z in ((.095,.1),(-.035,.125)):
    T=frame((x+.103,y,z),(1,0,0)); b.rod(0,.006,.02,'zinc',T,24); b.rod(.006,.024,.0125,'zinc',T,20); b.hexbolt(T@tr(.024),.011,.009,'zinc',False)
    b.tube([(x+.118,y-.012,z+.004),(x+.123,y-.019,z-.03),(x+.121,y-.015,z-.062),(x+.121,y,z-.070),(x+.121,y+.015,z-.062),(x+.123,y+.019,z-.03),(x+.118,y+.012,z+.004)],.0036,'zinc',10,.008)
    b.tube([(x+.128,y,z+.008),(x+.14,y-.02,z+.03),(x+.12,y-.03,z+.04)],.0035,'zinc',8,.01)
b.box(x,.0,TB+.005,.27,.34,.008,'milled',c=.002); b.box(x,0,-.2,.19,.2,.10,'blue')
for y in (-.13,.13):
    b.box(x,y*1.12,-.226,.235,.007,.085,'milled')
    for u in (-.09,.09): b.hexbolt(OUTX(x+u,y*1.12+.0035,-.20),.009,.007,'zinc')
for k,mat in (): b.rod(0,.03,.007,'brass',frame((x-.05+.1*k,-.08,.166),(0,-.4,1)),12); b.tube([(x-.05+.1*k,-.09,.195),(x-.05+.1*k,-.15,.225),(x-.03+.08*k,-.26,.20),(x+.0+.06*k,-.42,-.05),(x+.05*k,-.62,-.3),(x+.04*k,-.6,-.7)],.0085,mat,12)
# ---------- valve before the solenoid, DT2 on the pipe behind it
gatevalve(1.835); b.name('beam pipe'); pipe(1.60,1.80,.034); 
def trim(x,n):
    b.name(n)
    for y,z,w,h in ((0,.054,.13,.018),(0,-.054,.13,.018),(.058,0,.018,.09),(-.058,0,.018,.09)): b.box(x,y,z,.0381,w,h,'iron')
    for z in (.045,-.045): b.box(x,0,z*.9,.056,.085,.011,'coil',c=.005)
    for y in (.045,-.045): b.box(x,y,0,.052,.010,.06,'coil',c=.005)
    b.box(x,0,(-.063+TB)/2,.03,.05,-.063-TB,'milled'); b.tube([(x,.06,.05),(x-.02,.09,.1),(x-.04,.02,.16),(x-.05,-.2,.1),(x-.05,-.4,-.2)],.003,'cable_red',8); b.tube([(x+.01,.06,.05),(x-.0,.095,.1),(x-.02,.02,.17),(x-.04,-.2,.11),(x-.04,-.4,-.2)],.003,'cable',8)
trim(1.6543,'DT2'); trim(.7208,'DT1')
# ---------- L1: seven brazed copper cells under a rolled aluminium sheet
b.name('L1'); xm=1.18745; h=.4617; Rc=.1185; edges=np.linspace(-.4036,.4036,8)
b.rev([(-h+.03,.032),(-h+.03,.05),(-.415,.05),(-.415,Rc+.013),(-.403,Rc+.013),(-.403,Rc)],'copper',AX(xm,0,0),128,c=.0015); b.rev([(.403,Rc),(.403,Rc+.013),(.415,Rc+.013),(.415,.058),(h-.045,.058),(h-.045,.045),(h-.012,.045),(h-.012,.032)],'copper',AX(xm,0,0),128,c=.0015)
for p,q in zip(edges,edges[1:]): b.rev([(p,Rc-.001),(p+.0004,Rc),(q-.0004,Rc),(q,Rc-.001)],'copper',AX(xm,0,0),128,c=.0002)
for q in edges[1:-1]: b.rev([(q-.0016,Rc+.0001),(q,Rc+.0009),(q+.0016,Rc+.0001)],'braze',AX(xm,0,0),128,c=.0003)
for a in range(0,360,45):
    T=AX(xm,0,0)@rot('x',a+10); b.tube([T[:3,:3]@np.array([u,Rc+.009,0])+T[:3,3] for u in (-.40,-.2,0,.2,.40)],.0065,'copper',10,.2)
flg(xm+h-.003); flg(xm-h+.010); b.rod(xm+h-.05,xm+h-.018,.049,'steel',seg=64,caps=(0,0))
# sheet: two halves that meet with a lap on the aisle side, a little wavy, stands off the copper
Rs=.166; a=np.radians(np.linspace(-14,346,220)); u=np.linspace(xm-.44,xm+.30,60); A,U=np.meshgrid(a,u,indexing='ij')
wob=.0016*np.sin(5*A+3*U)+.0012*np.sin(11*A-9*U+1)+.0010*np.sin(2*A+14*U)+.0035*np.exp(-((A-a[0])/.12)**2)
r=Rs+wob; P=np.stack([U,r*np.cos(A),r*np.sin(A)],-1); da=np.gradient(P,axis=0);du=np.gradient(P,axis=1);N=np.cross(da,du);N/=np.linalg.norm(N,axis=-1,keepdims=True); N*=np.sign((N[...,1]*np.cos(A)+N[...,2]*np.sin(A)))[...,None]
b.grid(P,N,(a-a[0])*Rs,u-u[0],'sheet'); Q=P.copy();Q[...,1]-=.0012*np.cos(A);Q[...,2]-=.0012*np.sin(A); b.grid(Q,-N,(a-a[0])*Rs,u-u[0],'sheet_in')
b.box(xm-.07,Rs*np.cos(np.radians(-14))+.0025,Rs*np.sin(np.radians(-14)),.735,.0012,.03,'sheet',c=.0004)
for t in np.linspace(-.40,.27,7): b.rod(0,.0022,.004,'zinc',frame((xm+t,Rs*.9703+.003,Rs*-.2419),(0,1,-.2)),12)
for t in (-.3,-.06,.2): 
    for aa in (78,): T=AX(xm+t,0,0)@rot('x',aa); b.rod(0,.012,.006,'zinc',T@frame((0,Rs,0),(0,1,0)),12)
for u0 in (.17,-.14,-.33):
    for y in (-.075,.075):
        b.box(xm+u0,y,(-.15+TB)/2-.004,.036,.028,-.15-TB+.03,'milled'); b.box(xm+u0,y+np.sign(y)*.02,TB+.005,.045,.07,.01,'milled'); b.hexbolt(ZP(xm+u0,y+np.sign(y)*.038,TB+.01),.008,.006)
for k in range(5): b.tube([(xm-.02+.022*k,-.03+.012*k,-.15),(xm-.02+.025*k,.0,-.24),(xm+.01+.02*k,-.02-.02*k,-.42),(xm-.05+.03*k,-.1,-.75),(xm-.2+.05*k,-.3,-.9)],.0085,'hose_red' if k%2 else 'hose_green',12)
# waveguide to L1 from above: grey, black bellows, bend at the top
b.name('waveguide'); wx,wy=xm-.02,-.235; ww,wd=.172,.09
b.box(wx,-.17,.02,ww,.14,wd,'copper',c=.002); b.box(wx,wy-.02,.08,ww,wd,.2,'wg',c=.002)
for z in (.19,.205,.455,.47,.70,.715): b.box(wx,wy-.02,z,.225,.142,.013,'wg' if z>.3 or z<.2 else 'milled',c=.001)
for z in (.198,.463,.708):
    for sx in (-1,1):
        for q in np.linspace(-.05,.05,4): b.hexbolt(ZP(wx+sx*.1,wy-.02+q,z+.012),.0065,.005,'black_oxide',False,12)
        for q in np.linspace(-.075,.075,5): b.hexbolt(ZP(wx+q,wy-.02+sx*.058,z+.012),.0065,.005,'black_oxide',False,12)
n=20
for k in range(n): b.box(wx,wy-.02,.218+k*.0118,.196,.114,.0062,'rubber',c=.0028)
b.box(wx,wy-.02,.33,.172,.092,.23,'rubber'); b.box(wx,wy-.02,.585,ww,wd,.22,'wg',c=.002); b.box(wx+.0,wy+.0262,.60,.075,.0008,.045,'label_blue',c=.0002)
q=[]; 
for t in np.linspace(0,90,13): q.append((wy-.02-.14+(.14+wd/2)*np.cos(np.radians(t)),.722+(.14+wd/2)*np.sin(np.radians(t)),0))
for t in np.linspace(90,0,9): q.append((wy-.02-.14+(.14-wd/2)*np.cos(np.radians(t)),.722+(.14-wd/2)*np.sin(np.radians(t)),0))
b.plate(q,ww,'wg',AX(wx,0,0)); b.box(wx,wy-.37,.862,ww,.42,wd,'wg',c=.002)
# ---------- pump stack on the pipe between tank and gun
b.name('pump stack'); x=.605; Z=ZP(x,0,0); pipe(.42,.69,.032); flg(.695); flg(.505,.1135,.033)
b.rod(.02,.13,.0318,'steel',Z,48,caps=(0,0)); b.cf(Z@tr(.135),.1135,.032); b.rod(.15,.26,.0318,'steel',Z,48,caps=(0,0)); b.cf(Z@tr(.27),.1135,.032); b.rod(.285,.36,.045,'steel',Z,48); b.cf(Z@tr(.375),.1135,.032)
for z,ax in ((.21,1),(.33,-1)): b.rod(.02,.075,.0175,'steel',frame((x,0,z),(ax*.3,1,0)),32); b.cf(frame((x,0,z),(ax*.3,1,0))@tr(.085),.0695,.017,.0127); b.rod(.1,.14,.012,'black_an',frame((x,0,z),(ax*.3,1,0)),24)
b.rod(.392,.72,.0285,'steel',Z,48); b.cf(Z@tr(.73),.1135,.032); b.rod(.745,1.3,.0318,'steel',Z,40)
b.box(x,-.03,-.16,.02,.05,.2,'milled')
# ---------- SolM (its housing is ours) and the turquoise pair SolBF, cradle, gun between them
def disc(x,w,Rd,ri,n=12):
    T=AX(x,0,0); b.rev([(-w/2,ri),(-w/2,Rd),(w/2,Rd),(w/2,ri),(-w/2,ri)],'turq',T,160,c=.003)
    for k in range(n):
        for sg in (1,-1): b.socket(T@(I if sg>0 else rot('z',180))@rot('x',360*(k+.5)/n)@tr(w/2,Rd-.022,0),.0065,'turq',12)
b.name('SolM'); disc(.3017,.10,.16,.05,8); b.box(.3017,0,-.215,.09,.24,.11,'milled')
for sg in (-1,1): b.plate([(sg*.04,-.27),(sg*.17,-.27),(sg*.17,-.05),(sg*.155,-.05),(sg*.13,-.12)],.1,'milled',AX(.3017,0,0))
b.name('SolBF')
for x in (-.074,.074): disc(x,.096,.272,.075,12)
b.ring(.125,.131,.05,.115,'steel',seg=96)
for k in range(10): b.hexbolt(AX(.131,0,0)@rot('x',36*k)@tr(0,.1,0),.008,.006,'bolt')
for x in (-.074,.074):
    for sg in (-1,1): b.plate([(sg*.09,-.271),(sg*.3,-.271),(sg*.3,-.09),(sg*.275,-.05),(sg*.255,-.115),(sg*.2,-.195),(sg*.12,-.249)],.075,'milled',AX(x,0,0),c=.002)
    for y in (-.28,.28): b.socket(AX(x+.0375,y,-.2)@I,.009)
b.name('Gun'); b.rev([(-.20,0),(-.20,.09),(-.13,.09)],'copper',I,96,c=.002); b.rev([(.10,.05),(.209,.05),(.209,.03)],'copper',I,96,c=.002); pipe(.2,.45,.030); flg(.228,.0865,.031,.0155); flg(.405)
for sg in (-1,): b.cf(AX(-.215,0,0),.152,.03,.02)
b.rod(-.42,-.235,.032,'steel',seg=48); b.cf(AX(-.43,0,0),.1135,.03); b.rod(-.62,-.445,.02,'steel'); b.box(-.72,0,0,.16,.12,.12,'milled')
b.name('water'); bx,by=-.02,-.36
b.box(bx,by,.52,.46,.02,.24,'acryl'); 
for z,m in ((.45,'brass'),(.57,'brass')): b.rod(-.2,.2,.013,m,AX(bx,by+.035,z),20)
for k in range(8):
    for z,m,o in ((.45,'hose_green',0),(.57,'hose_red',.02)):
        x=bx-.175+.05*k; b.rod(.013,.06,.0055,'brass',frame((x,by+.035,z),(0,1,.15)),12); b.hexbolt(frame((x,by+.075,z+.006),(0,1,.15)),.009,.009,'brass',False,10)
        e=(-.074 if k<4 else .074)+(k%4-1.5)*.02; b.tube([(x,by+.095,z+.008),(x+.01,by+.16,z+.03+o),(x*.6+e*.4,by+.23+j(.02),z-.02+o),(e,by+.28,.36+j(.02)),(e,-.075,.285)],.0065,m,10)
for k in range(7): x=-.25+.07*k; b.tube([(x,by-.02,.6),(x+j(.02),by-.05,.8),(x*.8+.05+j(.03),by-.12,1.05),(x*.7+.1,by-.2,1.36)],.008+.004*(k%3==0),['cable','cable','cable_red','hose_green','cable','cable_blue','cable'][k],10)
b.box(.16,-.32,.63,.20,.09,.05,'yellow',AX(0,0,0)@rot('y',4),c=.004); b.tube([(.35,-.55,1.36),(.62,-.45,1.02),(.55,-.42,.72),(.2,-.38,.55),(-.1,-.36,.62)],.006,'cable_blue',10)
b.tube([(-.55,.1,1.3),(-.75,.35,1.05),(-.8,.45,.7),(-.5,.35,.45),(-.2,.05,.4),(-.15,-.2,.45)],.0055,'cable_blue',10)
# ---------- under the table: ion pumps, boxes, cables
b.name('under the table')
for x,y in ((1.02,.02),):
    b.box(x,y,-.62,.30,.26,.23,'pump',c=.004); b.rod(-.50,-.40,.05,'steel',ZP(x,y,0),48); b.cf(ZP(x,y,-.40),.152,.05,.02); b.box(x,y,-.76,.34,.72,.03,'milled')
    b.rod(-.36,-.205,.0318,'steel',ZP(x,y,0),40)
    for u in (-.12,.12): b.box(x+u,y+.135,-.62,.045,.01,.2,'pump',c=.002)
    b.box(x+.03,y+.1305,-.66,.07,.001,.035,'label_white',c=.0002); b.tube([(x+.1,y-.13,-.6),(x+.12,y-.25,-.7),(x+.05,-.4,-1.0),(x-.4,-.42,-1.17)],.006,'cable_red',10)
b.box(2.02,-.05,-.80,.36,.28,.17,'steelbox',c=.003); b.box(.35,-.02,-.78,.4,.3,.22,'pump',c=.004); b.box(-.45,.02,-.75,.42,.34,.26,'dark',c=.004)
for k in range(9):
    y=-.44-.03*(k%3)-j(.01); z0=-.52-.02*(k%4); pts=[(3.3-.05*k,y,z0)]
    for q in range(1,10): pts.append((3.3-.05*k-.5*q,y+j(.02),z0-(.10+.05*R.random())*(q%2)-.0*q))
    b.tube(pts,.004+.0025*(k%3),['cable','cable','cable_blue','cable','cable_red','cable','hose_green','cable','cable'][k],8,.04)
for k in range(5): x=2.3-.35*k; b.tube([(x,-.40,-.42),(x+.03,-.2,-.72+j(.05)),(x-.05+j(.05),0.05,-.98+j(.05)),(x-.15,-.15,-1.185),(x-.5,-.5,-1.192),(x-.9,-.8,-1.192)],.0055,'cable',10)
# ---------- the bunker
b.name('bunker'); XA,XB=-6.2,5.4; TOP=.95
def sheet3(o,u,v,mat,n):  # one flat rectangle, seen from the side of n
    o,u,v,n=(np.asarray(q,float) for q in (o,u,v,n)); P=np.stack([np.stack([o,o+v]),np.stack([o+u,o+u+v])]); b.grid(P,np.broadcast_to(n,(2,2,3)).copy(),np.array([0,np.linalg.norm(u)]),np.array([0,np.linalg.norm(v)]),mat)
for x0 in np.arange(XA,XB,1.0): 
    for y0 in (-1.15,.45): sheet3((x0,y0,FL),(1,0,0),(0,1.6,0),'floor',(0,0,1))
js=[-6.2,-3.75,-1.35,-.55,1.93-.0,3.6,5.4]
for k,(p,q) in enumerate(zip(js,js[1:])):   # cast slabs that do not quite stand in line
    y=WALL+(0,.012,.0,-.035,.008,-.006)[k]; b.box((p+q)/2,y-.15,(FL+TOP)/2+.004*(k%2),q-p-.011,.30,TOP-FL+.008*(k%2),'wall',c=.009,skip='z- y- y+')
    n=max(1,round((q-p)/.9)); w=(q-p-.029)/n; zt=(FL+TOP)/2+.004*(k%2)+(TOP-FL+.008*(k%2))/2-.009; b.box(0,0,0,0,0,0,'wall') if 0 else None
    for i in range(n):
        for z0,z1 in ((FL,-.35),(-.35,.3),(.3,zt)): sheet3((p+.0145+i*w,y,z0),(w,0,0),(0,0,z1-z0),'wall',(0,1,0))
    for s,e,o in ((p+.0055,p+.0145,-1),(q-.0145,q-.0055,1)): b.grid(np.array([[[s,y-.009*(o<0),FL],[s,y-.009*(o<0),zt]],[[e,y-.009*(o>0),FL],[e,y-.009*(o>0),zt]]]),np.array([[[-.0+min(o,0)*1.,1e-3+(o>0),0]]*2,[[max(o,0)*1.,1e-3+(o<0),0]]*2],float),np.array([0,.0127]),np.array([0,zt-FL]),'wall')
    b.grid(np.array([[[p+.0055,y,zt],[p+.0055,y-.009,zt+.009]],[[q-.0055,y,zt],[q-.0055,y-.009,zt+.009]]]),np.array([[[0,1,0],[0,0,1]]]*2,float),np.array([0,q-p]),np.array([0,.0127]),'wall')
b.box(-.95,WALL+.13,(FL+CEIL)/2,.42,.32,CEIL-FL,'wall',c=.008,skip='z- y- z+')                     # pier
sheet3((XA,WALL-.55,TOP-.02),(XB-XA,0,0),(0,.4,0),'dark',(0,0,1)); sheet3((XA,WALL-.5,TOP-.1),(XB-XA,0,0),(0,0,.7),'dark',(0,1,0))
for i in range(10):
    for k in range(4): sheet3((XA+1.16*i,WALL-.5+1.2*k,CEIL),(1.16,0,0),(0,1.2,0),'ceil',(0,0,-1))
    sheet3((XA+1.16*i,3.1,FL),(1.16,0,0),(0,0,CEIL-FL),'wall',(0,-1,0))
for k in range(4):
    for z0 in (FL,FL+1.29): sheet3((XA,WALL-.5+1.2*k,z0),(0,1.2,0),(0,0,1.29),'wall',(1,0,0))
sheet3((XB,WALL-.5,FL),(0,4.8,0),(0,0,CEIL-FL),'wall',(-1,0,0))
for x in np.arange(XA+.4,XB,1.22): b.box(x,.75,CEIL-.055,.012,4.8,.11,'black_steel',c=.001); b.box(x,.75,CEIL-.105,.10,4.8,.010,'black_steel',c=.002)
for x0 in np.arange(-5.4,5.2,1.55):
    for y0 in (.95,): 
        b.plate([(-.17,.0),(.17,.0),(.13,.055),(-.13,.055)],1.24,'lampbox',AX(x0+.62,y0,CEIL-.19)); b.box(x0+.62,y0,CEIL-.196,1.22,.30,.012,'lamp',c=.002)
for x0 in np.arange(-5.0,5.2,3.1): b.box(x0+.62,-.62,CEIL-.196,1.22,.13,.012,'lamp',c=.002); b.box(x0+.62,-.62,CEIL-.165,1.24,.16,.05,'lampbox',c=.002)
# ladder trays with cables over the wall and over the table
for y0,z0 in ((-.98,1.10),(.28,1.17)):
    for d in (-.15,.15): [b.box(XA+1.16*(i+.5),y0+d,z0,1.158,.008,.07,'galv',c=.001) for i in range(10)]
    for x in np.arange(XA+.1,XB,.25): b.box(x,y0,z0-.022,.025,.30,.014,'galv',c=.001)
    for k in range(9):
        pts=[(x,y0-.12+.03*k+j(.012),z0+.0+.010*(k%3)+j(.004)) for x in np.arange(XA,XB+.1,.55)]; [b.tube(pts[i:i+4],.006+.004*(k%4==0),['cable','cable','cable_blue','cable','cable_red','cable','cable','hose_green','cable'][k],8,.11) for i in range(0,len(pts)-1,3)]
# black pipes at the joints, clamps, yellow tags; strut with bolts; conduit and boxes on the wall
def vpipe(x,y,r,z0=FL,z1=CEIL,mat='pipe_black'): 
    b.rod(z0,z1,r,mat,ZP(x,y,0),32); 
    for z in (-.55,.32,.62): 
        if z0<z<z1: b.ring(z-.012,z+.012,r,r+.005,'zinc',ZP(x,y,0),32); b.box(x+r+.012,y,z,.022,.02,.024,'zinc')
vpipe(3.02,WALL+.075,.036); b.box(3.02,WALL+.112,.70,.10,.006,.045,'yellow'); b.box(3.0,WALL+.114,.64,.05,.004,.06,'yellow'); b.box(2.93,WALL+.03,.63,.09,.05,.07,'brass'); 
b.box(1.075,WALL+.03,(FL+CEIL)/2,.041,.041,CEIL-FL,'galv'); 
for z in np.arange(FL+.1,CEIL,.05): b.box(1.075,WALL+.0512,z,.014,.0012,.028,'dark',c=.0004)
vpipe(.965,WALL+.07,.034); vpipe(.865,WALL+.07,.024); b.box(1.0,WALL+.075,.80,.19,.07,.13,'galv',c=.002); b.hexbolt(YP(1.03,WALL+.11,.83),.011,.008); b.hexbolt(YP(.96,WALL+.11,.77),.011,.008)
b.tube([(1.0,WALL+.06,1.3),(1.25,WALL+.06,1.06),(1.2,WALL+.07,1.0),(.99,WALL+.10,.96),(.965,WALL+.08,.8)],.032,'pipe_black',16)
b.box(1.78,WALL+.02,1.13,.22,.12,.18,'boxgrey'); b.box(1.45,WALL+.10,1.04,.16,.10,.12,'boxgrey'); b.box(.62,WALL+.075,.62,.24,.13,.36,'boxgrey',c=.004); b.box(.62,WALL+.1405,.69,.09,.001,.055,'label_white',c=.0002); b.rod(0,.02,.014,'red_plastic',YP(.70,WALL+.14,.56),20)
b.rod(.80,CEIL,.0135,'galv',ZP(.62,WALL+.05,0),16); b.rod(-1.0,.44,.0135,'galv',ZP(.56,WALL+.05,0),16); b.box(.56,WALL+.05,-.35,.07,.055,.11,'galv')
b.rod(XA,XB,.021,'pipe_black',AX(0,WALL+.045,-.02+.0),20) if 0 else None
for k,(z,rr,m) in enumerate(((-1.02,.021,'pipe_red'),(-.965,.021,'pipe_red'),(-.91,.016,'copper'),(-.87,.016,'copper'))): [b.rod(XA+1.16*i,XA+1.16*(i+1),rr,m,AX(0,WALL+.055,z),20,caps=(0,0)) for i in range(10)]
for x in (-.18,-.02): b.rod(-.4,CEIL,.030,'pipe_black',ZP(x-.3,WALL+.06,0),24)
b.box(1.2,-.93,-1.0,4.6,.22,.36,'dark',c=.006); b.box(1.6,-.90,-.79,3.2,.10,.05,'cable',c=.01)
# old anchor holes, patched spots
for k in range(46): b.rod(0,.0006,float(R.uniform(.003,.007)),'hole',YP(float(R.uniform(-3.5,3.5)),WALL+(.0085 if 0 else .0135),float(R.uniform(-.9,.9))),12,c=0)
# beyond the gun: the older line on its own table, steel vessels and valves
b.box(3.02,WALL+.1,.70,.001,.001,.001,'yellow')
b.name('older line (ours, after the photograph\'s right edge)')
for y in (-.55,.02): prof(AX(-3.3,y,-.52),1.75,caps=(1,1))
for x in (-3.2,-2.45,-1.65): 
    for y in (-.55,.02): prof(ZP(x,y,FL),.635)
    prof(YP(x,-.505,-.52),.48)
for k,x in enumerate((-1.72,-2.05,-2.45,-2.85)):
    y=-.27; Z=ZP(x,y,0); b.rod(-.475,.32+.12*(k%2),.038,'steel',Z,40); 
    for z in (-.40,-.15,.12,.30+.12*(k%2)): b.cf(Z@tr(z),.1135,.036,skipb=k>1)
    b.rod(-.16,.16,.0318,'steel',YP(x,y,-.02),40); b.cf(YP(x,y+.17,-.02),.1135,.03); b.rod(-.17,.17,.0318,'steel',AX(x,y,-.02),40)
    b.rod(.45,.57,.04,'black_an' if k%2 else 'steel',Z,40)
b.box(-1.62,.02,-.32,.30,.22,.23,'pump',c=.004); b.tube([(-1.6,.05,.3),(-1.5,.15,0),(-1.55,.2,-.3),(-1.8,.2,-.6),(-2.3,.1,-.8)],.016,'steel',14,.02,wave=(.0025,.007)); b.tube([(-1.75,-.2,.55),(-1.6,-.1,.75),(-1.2,-.15,.72),(-.9,-.3,.5),(-.85,-.5,.1)],.019,'steel',14,.02,wave=(.003,.008))
b.box(-3.9,-.6,-.35,.6,.75,1.7,'rack',c=.005); 
for k in range(8): b.box(-3.595,-.6,-1.02+.2*k,.02,.68,.18,['boxgrey','dark','steelbox','boxgrey'][k%4],c=.002)
# aisle: a white bench's edge near the photographer, a cart far back
b.name('aisle'); b.box(-3.2,1.9,-.35,.9,.5,.03,'boxgrey'); b.box(-3.2,1.9,-.85,.9,.5,.03,'boxgrey')
for x in (-3.62,-2.78):
    for y in (1.68,2.12): b.box(x,y,-.72,.03,.03,.78,'boxgrey'); b.rod(-.02,.02,.045,'rubber',frame((x,y,FL+.05),(0,1,0)),24)
b.box(-3.35,1.9,-.25,.3,.32,.17,'steelbox'); b.box(-3.0,1.85,-.29,.18,.25,.09,'yellow')
if __name__=='__main__':
    T=sum(len(p['F']) for p in b.p); A=sum(np.ptp(p['UV'],0).prod() for p in b.p); print('patches',len(b.p),'triangles',T,'chart area m2',round(A,1))
    mats=sorted({p['mat'] for p in b.p}); print(len(mats),mats)
    o=0;V=[];N=[];F=[];U=[];M=[];C=[];S=[];r=[]
    for k,p in enumerate(b.p): V.append(p['P']);N.append(p['N']);F.append(p['F']+o);U.append(p['UV']);M.append(np.full(len(p['F']),mats.index(p['mat'])));C.append(np.full(len(p['F']),k));S.append(p['part']);r.append(p['rnd']);o+=len(p['P'])
    np.savez(sys.argv[1] if len(sys.argv)>1 else 'geo.npz',V=np.concatenate(V),N=np.concatenate(N),F=np.concatenate(F),U=np.concatenate(U),M=np.concatenate(M),C=np.concatenate(C),part=np.array(S),rnd=np.array(r),mats=np.array(mats),names=np.array(b.names))
