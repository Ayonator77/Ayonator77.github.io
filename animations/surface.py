# The share of routes through each intersection of a 10-by-10 grid, drawn as a smooth solid.
from common import *
from math import comb,sin,cos,radians,sqrt
import bisect,cairo
from scipy.interpolate import RectBivariateSpline
config.frame_width=config.frame_height=8
N=10; S=2.36; TOP=3.0; FAR=20; MID=-.12; FINE=10; PX=2160
STATES=[None,(5,5),(6,4)]
def shares(closed):
    B={}
    for a in range(N+1):
        for b in range(N+1):
            f=comb(a+b,a)*comb(2*N-a-b,N-a)
            if closed:
                c,d=closed
                if a<=c and b<=d: f-=comb(a+b,a)*comb(c+d-a-b,c-a)*comb(2*N-c-d,N-c)
                elif a>=c and b>=d: f-=comb(c+d,c)*comb(a+b-c-d,a-c)*comb(2*N-a-b,N-a)
            B[a,b]=f
    if closed: B[closed]=0
    total=B[0,0]; inner={p:v/total for p,v in B.items() if p not in((0,0),(N,N))}
    m=max(inner.values()); return inner,[p for p in inner if inner[p]==m],m
DATA=[shares(k) for k in STATES]
# (time, tilt, turn, height, state): the view and the surface move between these keys
KEYS=[(0,0,0,0,0),(1.0,0,0,0,0),(3.4,50,-36,1,0),(5.4,50,-40,1,0),(6.4,48,-43,1,1),(9.1,48,-50,1,1),(10.1,48,-49,1,2),(12.8,48,-42,1,2),(13.6,50,-38,1,0),(15.6,0,0,0,0),(16.0,0,0,0,0)]
TOTAL=KEYS[-1][0]
def at(t):
    i=min(max(bisect.bisect_right([k[0] for k in KEYS],t)-1,0),len(KEYS)-2); a,b=KEYS[i],KEYS[i+1]; e=smooth((t-a[0])/(b[0]-a[0]))
    if i in(3,5,7): e=(t-a[0])/(b[0]-a[0]); e=e*e*(3-2*e)
    return [a[j]+(b[j]-a[j])*e for j in(1,2,3)]+[a[4],b[4],e if a[4]!=b[4] else 0]
def view(tilt,turn):
    ct,st,cp,sp=cos(radians(turn)),sin(radians(turn)),cos(radians(tilt)),sin(radians(tilt))
    def P(a,b,z=0):
        x,y=(2*a/N-1)*S,(2*b/N-1)*S; u,v=x*ct-y*st,x*st+y*ct; h=z*TOP; depth=v*sp-h*cp; k=FAR/(FAR+depth)
        return np.array([u*k,(v*cp+h*sp)*k+MID,0]),depth
    return P
GRID=np.arange(N+1.); AXIS=np.linspace(0,N,N*FINE+1)
def field(k):
    """Heights on the fine mesh: a smooth surface through the exact shares."""
    inner=DATA[k][0]; g=np.zeros((N+1,N+1))
    for p,v in inner.items(): g[p]=v
    if STATES[k]:  # the closed point has no value, so the surface passes level under its marker
        a,b=STATES[k]; g[a,b]=(g[a-1,b]+g[a+1,b]+g[a,b-1]+g[a,b+1])/4
    g[0,0]=g[0,1]+g[1,0]-g[1,1]; g[N,N]=g[N,N-1]+g[N-1,N]-g[N-1,N-1]  # these two corners are cut off below
    return RectBivariateSpline(GRID,GRID,g,kx=3,ky=3)(AXIS,AXIS)
FIELDS=[field(k) for k in range(len(STATES))]
rgb=lambda h:np.array([int(h[i:i+2],16)/255 for i in(1,3,5)])
RAMP=[rgb(x) for x in(('#1B2E52','#2C56A0','#5B93F2','#A9C8FF') if DARK else ('#DCE8FD','#8FB4F6','#2F6BE0','#0B3FB3'))]
WALL=[rgb(x) for x in(('#16233D','#1D3157') if DARK else ('#B9CCF0','#9DB6E6'))]
SHADE=rgb('#0A1838' if DARK else '#0B3796')
BG,INK,HOT,RULE=[rgb(C[k]) for k in('bg','ink','two','rule')]
def ramp(v):
    x=np.clip(v/.53,0,1)*(len(RAMP)-1); i=np.minimum(x.astype(int),len(RAMP)-2); f=(x-i)[...,None]; R=np.array(RAMP); return R[i]*(1-f)+R[i+1]*f
def paint(tilt,turn,rise,i,j,e):
    P=view(tilt,turn); Z=FIELDS[i]*(1-e)+FIELDS[j]*e; H=Z*rise; k=PX/8
    ct,st,cp,sp=cos(radians(turn)),sin(radians(turn)),cos(radians(tilt)),sin(radians(tilt))
    def proj(a,b,z):
        x,y=(2*a/N-1)*S,(2*b/N-1)*S; u,v=x*ct-y*st,x*st+y*ct; h=z*TOP; q=FAR/(FAR+v*sp-h*cp); return (u*q+4)*k,(4-(v*cp+h*sp)*q-MID)*k,v
    surf=cairo.ImageSurface(cairo.FORMAT_RGB24,PX,PX); g=cairo.Context(surf); g.set_source_rgb(*BG); g.paint(); g.set_line_cap(cairo.LINE_CAP_ROUND); g.set_line_join(cairo.LINE_JOIN_ROUND)
    def path(pts):
        g.move_to(*pts[0][:2])
        for p in pts[1:]: g.line_to(*p[:2])
    g.set_source_rgb(*RULE); g.set_line_width(3)
    for n in range(N+1): path([proj(n,0,0),proj(n,N,0)]); path([proj(0,n,0),proj(N,n,0)])
    g.stroke()
    A,B=np.meshgrid(AXIS,AXIS,indexing='ij'); X,Y,V=proj(A,B,H)
    # Color by height, then shade with a soft light from the upper left
    mid=(Z[:-1,:-1]+Z[1:,:-1]+Z[1:,1:]+Z[:-1,1:])/4; col=ramp(mid); d=2*S/N/FINE
    dx=(H[1:,:-1]+H[1:,1:]-H[:-1,:-1]-H[:-1,1:])/2*TOP/d; dy=(H[:-1,1:]+H[1:,1:]-H[:-1,:-1]-H[1:,:-1])/2*TOP/d; size=np.sqrt(1+dx*dx+dy*dy)
    nx,ny=-(dx*ct-dy*st)/size,-(dx*st+dy*ct)/size; s=(.8/size-.42*nx+.3*ny-.8)[...,None]
    col=np.where(s>0,col+(1-col)*np.minimum(.4,s*.5),col+(SHADE-col)*np.minimum(.45,-s*.6))
    M=N*FINE; order=sorted(((V[a,b]+V[a+1,b+1],a,b) for a in range(M) for b in range(M)),reverse=True); line=BG
    for _,a,b in order:
        lo,hi=a+b,2*M-2-a-b
        if min(lo,hi)<FINE-1: continue
        c=[(a,b),(a+1,b),(a+1,b+1),(a,b+1)]
        if lo==FINE-1: c=c[1:]
        if hi==FINE-1: c=[c[0],c[1],c[3]]
        q=[(X[p],Y[p]) for p in c]; path(q); g.close_path(); g.set_source_rgb(*col[a,b]); g.set_line_width(1.6); g.fill_preserve(); g.stroke()
        for (p,r),on in((((a,b),(a+1,b)),b%FINE==0),(((a,b),(a,b+1)),a%FINE==0),(((a,b+1),(a+1,b+1)),(b+1)%FINE==0),(((a+1,b),(a+1,b+1)),(a+1)%FINE==0)):
            if on and p in c and r in c: path([(X[p],Y[p]),(X[r],Y[r])]); g.set_source_rgba(*line,.55); g.set_line_width(2.6); g.stroke()
    # Walls: only the sides that face the viewer
    edge=[(a,0) for a in range(FINE,M+1)]+[(M,b) for b in range(1,M-FINE+1)]+[(M-n,M-FINE+n) for n in range(1,FINE+1)]+[(a,M) for a in range(M-FINE-1,-1,-1)]+[(0,b) for b in range(M-1,FINE-1,-1)]+[(n,FINE-n) for n in range(1,FINE+1)]
    for p,r in zip(edge,edge[1:]):
        p0,r0=proj(p[0]/FINE,p[1]/FINE,0),proj(r[0]/FINE,r[1]/FINE,0)
        if (r0[0]-p0[0])<=0 or tilt<.5: continue
        slope=(r0[1]-p0[1])/(r0[0]-p0[0]); w=np.clip(.5+slope*.6,0,1); q=[(X[p],Y[p]),(X[r],Y[r]),r0,p0]; path(q); g.close_path(); g.set_source_rgb(*(WALL[0]*w+WALL[1]*(1-w))); g.set_line_width(1.6); g.fill_preserve(); g.stroke()
    spline=RectBivariateSpline(AXIS,AXIS,H,kx=1,ky=1); on=lambda a,b:proj(a,b,float(spline(a,b)[0,0]))
    # The marker sits on the surface at the closed point
    for n,w in((i,1-e),(j,e)):
        if i==j and w<1 or not STATES[n] or w<.02: continue
        x,y_,_=on(*STATES[n]); R=50*w; g.arc(x,y_,R,0,2*PI); g.set_source_rgb(*BG); g.fill_preserve(); g.set_source_rgb(*INK); g.set_line_width(8*w); g.stroke()
        for q in(1,-1): path([(x-.4*R,y_-.4*R*q),(x+.4*R,y_+.4*R*q)])
        g.set_line_width(9*w); g.stroke()
    tops={}
    for n,w in((i,1-e),(j,e)):
        for p in DATA[n][1]: tops[p]=tops.get(p,0)+w
    for p,w in tops.items():
        if w<.02: continue
        x,y_,_=on(*p); g.arc(x,y_,27*min(1,w),0,2*PI); g.set_source_rgb(*BG); g.set_line_width(7); g.stroke_preserve(); g.set_source_rgb(*HOT); g.fill()
    surf.flush(); im=np.ndarray((PX,PX,4),np.uint8,surf.get_data())[...,[2,1,0,3]].reshape(PX//2,2,PX//2,2,4).mean((1,3)).round().astype(np.uint8); im[...,3]=255
    return im
class Surface(Scene):
    def construct(self):
        t=ValueTracker(0)
        ends=[Dot(radius=.085,color=C['ink']) for _ in range(2)]; names=[tx('Start',size=32,color='soft'),tx('End',size=32,color='soft')]
        tags=[{p:tx(f'{100*d[2]:.1f}\\%',size=33) for p in d[1]} for d in DATA]
        # Header: the closure on the left and the busiest points on the right
        y=3.42; heads=[]
        for k,d in zip(STATES,DATA):
            left=tx(f'Closed $({k[0]},{k[1]})$' if k else 'No closure'); base(left.move_to([-3.05 if k else -3.45,0,0],aligned_edge=LEFT),y)
            mark=VGroup(Line([-.1,-.1,0],[.1,.1,0]),Line([-.1,.1,0],[.1,-.1,0])).set_stroke(C['ink'],3).move_to([-3.33,y+.12,0]) if k else VMobject()
            q=d[1]; right=tx('Busiest '+' and '.join(f'$({a},{b})$' for a,b in q)); base(right.move_to([3.45,0,0],aligned_edge=RIGHT),y)
            dot=Dot([right.get_left()[0]-.24,y+.12,0],radius=.1,color=C['two']); heads.append(VGroup(left,mark,right,dot))
        cap=base(tx('A higher point means a larger share of the routes',size=33,color='soft'),-3.74)
        pic=ImageMobject(np.zeros((PX//2,PX//2,4),np.uint8)); pic.height=8; holder=Mobject()
        labels=[m for g in tags for m in g.values()]; self.add(holder,pic,*ends,*names,*heads,*labels,cap)
        def upd(_):
            tilt,turn,rise,i,j,e=at(min(t.get_value(),TOTAL)); P=view(tilt,turn); pic.pixel_array=paint(tilt,turn,rise,i,j,e)
            z=lambda p:(DATA[i][0][p]*(1-e)+DATA[j][0][p]*e)*rise
            live=j if e>.5 else i; vis=abs(2*e-1) if i!=j else 1
            for n,g in enumerate(tags):
                for p,m in g.items(): m.move_to(P(*p,z(p))[0]+UP*.46); m.set_opacity(vis*(n==live)*min(1,max(0,rise*4-3)))
            for n,g in enumerate(heads):
                o=vis*(n==live); g[0].set_opacity(o); g[2].set_opacity(o); g[3].set_opacity(o)
                if STATES[n]: g[1].set_stroke(opacity=o)
            for m,q in zip(ends,((0,0),(N,N))): m.move_to(P(*q)[0])
            for m,(q,s) in zip(names,(((0,0),-1),((N,N),1))):
                w=min(1,tilt/45); g=radians(-90 if s<0 else 90-180*w); m.move_to(P(*q)[0]+np.array([.5*cos(g)+.14*s*w,.34*sin(g),0]))
        holder.add_updater(upd); upd(holder)
        if os.environ.get('AT'): t.set_value(float(os.environ['AT'])); upd(holder); return
        self.play(t.animate.set_value(TOTAL),run_time=TOTAL,rate_func=linear)
