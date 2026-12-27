import bpy,sys,math,random
import numpy as np
from mathutils import noise,Vector
which,out,res,spp=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4])
random.seed(4);np.random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene
def nz(p,s,o=3): return noise.fractal(Vector(p)*s,1,2,o)
def hx(h): 
    c=[int(h[i:i+2],16)/255 for i in(0,2,4)];return np.array([x/12.92 if x<.04 else((x+.055)/1.055)**2.4 for x in c])
def mat(name,rough=.5,coat=0,sss=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;b=next(x for x in n if x.type=='BSDF_PRINCIPLED')
    a=n.new('ShaderNodeVertexColor');a.layer_name='C';m.node_tree.links.new(a.outputs[0],b.inputs['Base Color'])
    b.inputs['Roughness'].default_value=rough;b.inputs['Coat Weight'].default_value=coat;b.inputs['Subsurface Weight'].default_value=sss;b.inputs['Subsurface Scale'].default_value=.08
    return m
M=dict(cer=mat('cer',.3,.3),matte=mat('matte',.9),wet=mat('wet',.25,.5,.15),gloss=mat('gloss',.22,.8),meat=mat('meat',.5,.25),leaf=mat('leaf',.5,.1),soup=mat('soup',.35,.25,.2))
def mesh(v,f,c,m,smooth=True):
    me=bpy.data.meshes.new('m');me.from_pydata([tuple(x) for x in v],[],f);a=me.color_attributes.new('C','FLOAT_COLOR','POINT')
    c=np.asarray(c,float);c=np.tile(c,(len(v),1)) if c.ndim==1 else c
    a.data.foreach_set('color',np.c_[c,np.ones(len(v))].astype('f4').ravel())
    if smooth: me.polygons.foreach_set('use_smooth',[True]*len(f))
    me.materials.append(M[m]);o=bpy.data.objects.new('o',me);S.collection.objects.link(o);return o
def grid(fn,nu,nv,m,cu=False,cv=False):
    v=[];c=[]
    for i in range(nu):
        for j in range(nv):
            p,k=fn(i/(nu if cu else nu-1),j/(nv if cv else nv-1));v.append(p);c.append(k)
    f=[(i*nv+j,((i+1)%nu)*nv+j,((i+1)%nu)*nv+(j+1)%nv,i*nv+(j+1)%nv) for i in range(nu if cu else nu-1) for j in range(nv if cv else nv-1)]
    return mesh(v,f,c,m)
def lathe(prof,col,m,n=128,sx=1,sy=1):
    P=np.array(prof,float);t=np.linspace(0,1,len(P));q=np.linspace(0,1,90)
    P=np.c_[np.interp(q,t,P[:,0]),np.interp(q,t,P[:,1])]
    for _ in range(4): P[1:-1]=(P[:-2]+2*P[1:-1]+P[2:])/4
    def fn(u,w):
        r,z=P[round(w*89)];a=u*2*math.pi;w2=1+.006*math.sin(3*a+1);p=(r*w2*math.cos(a)*sx,r*w2*math.sin(a)*sy,z)
        return p,col(r,z,a)
    return grid(fn,n,90,m,cu=True)
def tube(pts,rad,col,m,flat=1,n=12):
    P=[Vector(p) for p in pts];N=len(P)
    def fn(u,w):
        i=round(u*(N-1));t=(P[min(i+1,N-1)]-P[max(i-1,0)]).normalized();s=t.cross(Vector((0,0,1))).normalized();up=s.cross(t);a=w*2*math.pi;r=rad(u)
        return P[i]+s*r*math.cos(a)+up*r*math.sin(a)*flat,col(u,a)
    return grid(fn,N,n,m,cv=True)
def leaf(x,y,z,s,rot,c=hx('4c8a35')):
    def fn(u,w):
        w=w*2-1;wd=math.sin(math.pi*min(1,u*.96+.02))**.8*.42*(1+.16*math.sin(u*28));X=u*s;Y=w*wd*s
        Z=.10*s*math.sin(u*3)+abs(w)*.1*s
        return (x+X*math.cos(rot)-Y*math.sin(rot),y+X*math.sin(rot)+Y*math.cos(rot),z+Z),c*(.75+.6*abs(w)) if abs(w)>.12 else c*1.6
    return grid(fn,20,9,'leaf')
def ell(c,r,col,m,amp=0,fs=2,nu=20,nv=12,tilt=0):
    off=Vector((random.random()*50,)*3)
    def fn(u,w):
        a=u*2*math.pi;b=w*math.pi;d=Vector((math.sin(b)*math.cos(a),math.sin(b)*math.sin(a),math.cos(b)));k=1+amp*nz(d+off,fs)
        return (c[0]+d.x*r[0]*k,c[1]+d.y*r[1]*k,c[2]+d.z*r[2]*k),col*(1+.35*nz(d+off,3))
    return grid(fn,nu,nv,m,cu=True)
def wedge(loc,rot,R=.62,half=.52):
    rind,pith,fl,mem=hx('f2c21c'),hx('fff3c4'),hx('f9d648'),hx('fdf0a8')
    e=[]
    def shape(r,b,a): 
        x=r*R*1.18*math.cos(b);q=r*R*math.sin(b);return Vector((x,q*math.sin(a),q*math.cos(a)*1))
    def outer(u,w): return shape(1+.01*nz((u*9,w*9,0),2),w*math.pi,(u*2-1)*half),rind
    e.append(grid(outer,20,40,'wet'))
    for s in(-1,1):
        def face(u,w,s=s):
            b=w*math.pi;c=rind if u>.965 else pith if u>.87 else fl*(.86+.3*abs(nz((u*2,w*14,s),2)))
            if u<.87 and abs((w*5+.5)%1-.5)<.05: c=mem
            return shape(u,b,s*half),c
        e.append(grid(face,40,90,'wet'))
    for o in e: o.location=loc;o.rotation_euler=rot;
cream=hx('f3e3c6')
mesh([(-30,-30,0),(30,-30,0),(30,30,0),(-30,30,0)],[(0,1,2,3)],cream,'matte')
if which=='soup':
    def cc(r,z,a): return hx('5f8f95')*(1+.18*nz((r*2,z*5,a),1.5)) if not(r>1.93 and z>1.0) else hx('b98a5a')
    lathe([(0,.0),(.8,0),(.85,.12),(1.2,.25),(1.65,.6),(1.92,1.0),(2.02,1.2),(1.98,1.25),(1.92,1.2),(1.82,.98),(1.5,.6),(1,.35),(0,.3)],cc,'cer')
    L=.99;R=1.835
    def drz(x,y):  # swirl colour bleed
        a=math.atan2(y,x);r=math.hypot(x,y);return r,a
    pts=[]
    for i in range(260):
        t=i/259;a=.6+t*4.5*math.pi;r=.12+1.12*t;w=.05*math.sin(t*31)
        pts.append((math.cos(a)*(r+w)-.12,math.sin(a)*(r+w)*.95+.05,L+.012))
    PA=np.array(pts)[:,:2]
    def sp(u,w):
        a=u*2*math.pi;r=w*R;x,y=r*math.cos(a),r*math.sin(a);n=nz((x,y,3),1.7);d=np.min(np.hypot(PA[:,0]-x,PA[:,1]-y))
        c=hx('e88a24')*(1+.28*n);c=c+(hx('c8401a')-c)*math.exp(-(d/.085)**2)*.75
        if w>.93:c=c*.88
        return (x,y,L+.018*nz((x,y,0),2.2)+.03*max(0,w-.94)/.06),c
    grid(sp,220,110,'soup',cu=True)
    tube(pts,lambda u:(.028+.022*abs(math.sin(u*23))+.012*math.sin(u*57))*min(1,(1-u)*8+.15),lambda u,a:hx('c4300f'),'gloss',.45)
    for i in range(26):
        a=random.random()*6.28;r=random.random()**.5*1.55;s=random.uniform(.02,.055);ell((r*math.cos(a),r*math.sin(a),L+.015),(s,s,.012),hx('d8481a'),'gloss',nu=12,nv=6)
    for i in range(120):
        a=random.random()*6.28;r=abs(random.gauss(0,.6));s=random.uniform(.012,.028)
        if r<1.6: ell((r*math.cos(a)+.1,r*math.sin(a)-.1,L+.03),(s,s*.8,.012),hx(random.choice(['8e1f12','b3301a','56702c'])),'matte',.3,nu=7,nv=5)
    for k in range(3): leaf(.12,.02,L+.05,.42,k*2.1+.5)
    wedge((1.3,-2.15,.56),(math.pi+.55,0,.35));wedge((2.35,-1.2,.56),(math.pi+.6,0,-.5),.58)
    leaf(-2.25,-1.55,.03,.5,.4);leaf(-2.2,-1.6,.03,.45,2.6);leaf(-2.2,-1.55,.03,.42,-1)
    tgt,dist,lens=(.2,-.25,.45),10.9,62
else:
    lathe([(0,.0),(1.6,0),(1.7,.1),(2.4,.2),(2.95,.42),(3.0,.47),(2.93,.5),(2.4,.3),(1.75,.17),(0,.15)],lambda r,z,a:hx('b98a5a') if r>2.9 else hx('eee6d6')*(1+.05*nz((r,a,z),2)),'cer',sx=.93,sy=.83)
    def sauce(u,w):
        a=u*2*math.pi;r=w*(1.95+.22*nz((math.cos(a)*1.5,math.sin(a)*1.5,1),1.3));x,y=r*math.cos(a)*1.12,r*math.sin(a)*.86
        return (x,y,.2+.05*(1-w**6)+.02*nz((x,y,0),3)),hx('c9431b')*(1+.4*nz((x,y,5),2))
    grid(sauce,120,50,'gloss',cu=True)
    def egg(cx,cy,rot,L=1.62):
        ca,sa=math.cos(rot),math.sin(rot);T=lambda x,y,z:(cx+x*ca-y*sa,cy+x*sa+y*ca,z)
        def rad(t): return .60*(max(0,1-abs(t)**2.6))**.5*(1-.17*t)
        def slit(t): return .43*max(0,1-(t/.8)**2)**.6
        def body(u,w):
            t=(w*2-1);r=rad(t);a=u*2*math.pi;y=r*math.sin(a);z=r*math.cos(a)*.82
            s=slit(t);k=1+.035*nz((t*3,math.cos(a)*2,math.sin(a)*2+cx),1.6)
            c=hx('38183f')*(1+.5*nz((t*4,a,cy),1.2))
            if z>0 and abs(y)<s:
                z*=1-.42*min(1,(1-abs(y)/s)*3);c=hx('b98042')
            elif z>0 and abs(y)<s+.085: c=hx('d9a960')*(1+.3*nz((t*9,y*9,1),1))
            return T(t*L,y*k,.62+z*k),c
        grid(body,120,110,'gloss',cu=True)
        for i in range(520):
            t=random.uniform(-.76,.76);s=slit(t)*.97;y=random.uniform(-1,1)*s;h=.62+rad(t)*.62+.20*(1-(y/s)**2)*max(0,1-(t/.8)**4)+random.uniform(-.05,.05)
            q=random.uniform(.045,.095);cl=random.choice(['7a4022','8c4b27','6a3319','9c5a30','a8431f']) if random.random()>.1 else random.choice(['e8c78c','cf3a1c','5d8a35'])
            ell(T(t*L,y,h),(q*1.2,q,q*.8),hx(cl)*1.05,'meat',.55,1.6,12,8)
        # tomato half-slices
        for t in(-.42,-.05):
            x0,y0,_=T(t*L,.02,0);R=.3
            def tom(u,w,t=t):
                a=u*2*math.pi;r=R*min(w*1.25,1);z=1.29+(0.0 if w<.8 else -.09*(w-.8)/.2);b=r/R
                sg=(a*3/(2*math.pi)+.1)%1;c=hx('d8301c') if b>.84 else hx('ea6a3e') if(b<.2 or abs(sg-.5)>.40) else hx('d9481f')
                if .3<b<.78 and .16<sg<.84 and nz((math.cos(a)*b*9,math.sin(a)*b*9,t),1)>.16:c=hx('f3cf7e')
                X=r*math.cos(a);Y=r*math.sin(a)
                return T(t*L+X,.0+Y,z+.10*X-.12*Y*Y/R*2),c
            grid(tom,72,30,'wet',cu=True)
        pp=[T((.18+.62*i/40)*L,.10*math.sin(i/40*3.4)-.03,1.26-.24*(i/40)**2+.05*math.sin(i/40*3.1)) for i in range(41)]
        tube(pp,lambda u:.115*(1-u**3*.93)*min(1,.55+u*4),lambda u,a:hx('5f9a2e')*(1+.25*math.sin(a*3+u*4)),'gloss')
        tube([T((.18-.09*i/8)*L,-.03+.03*i/8,1.26+.09*i/8) for i in range(9)],lambda u:.04,lambda u,a:hx('86a84a'),'leaf')
        # stem
        tube([T(-L*(.93+.2*i/12),.0,.62+.16*(i/12)**2) for i in range(13)],lambda u:.30*(1-u)**1.6+.075,lambda u,a:hx('6f7f35')*(1+.3*math.sin(a*5)),'leaf')
    egg(.12,.68,.10);egg(-.08,-.72,.06)
    for x,y,r in[(2.1,-.75,.4),(2.25,-.65,2.3),(2.2,-.8,-1.3)]: leaf(x-.1,y+.6,.36,.42,r)
    for i in range(45):
        a=random.random()*6.28;r=random.uniform(.6,2.3);s=random.uniform(.02,.045);ell((r*math.cos(a),r*math.sin(a)*.85,.29),(s,s,.02),hx(random.choice(['4c8a35','5f9a3e'])),'leaf',.3,nu=7,nv=5)
    tgt,dist,lens=(0,-.05,.4),11,62
cam=bpy.data.cameras.new('c');cam.lens=lens;co=bpy.data.objects.new('c',cam);S.collection.objects.link(co);S.camera=co
el=math.radians(52);t=Vector(tgt);co.location=t+Vector((0,-math.cos(el),math.sin(el)))*dist;co.rotation_euler=(t-co.location).to_track_quat('-Z','Y').to_euler()
def area(loc,size,e,col):
    l=bpy.data.lights.new('l','AREA');l.size=size;l.energy=e;l.color=col;o=bpy.data.objects.new('l',l);o.location=loc;o.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler();S.collection.objects.link(o)
area((-11,8.2,13),4.6,2350,(1,.93,.82));area((6,-3,6),6,170,(.85,.92,1))
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;bg=next(n for n in w.node_tree.nodes if n.type=='BACKGROUND');bg.inputs[0].default_value=(1,.95,.88,1);bg.inputs[1].default_value=.5
S.render.engine='CYCLES';S.cycles.samples=spp;S.cycles.use_denoising=True;S.cycles.max_bounces=5;S.render.resolution_x=S.render.resolution_y=res;S.view_settings.view_transform='Standard';S.render.filepath=out;bpy.ops.render.render(write_still=True)
