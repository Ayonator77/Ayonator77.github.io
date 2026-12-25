# The share of routes through each intersection of a 10-by-10 grid, drawn as a surface.
from common import *
from math import comb,sin,cos,radians,sqrt
import bisect
config.frame_width=config.frame_height=8
N=10; S=2.36; TOP=3.9; FAR=17; MID=-.12
STATES=[None,(5,5),(4,6)]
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
KEYS=[(0,0,0,0,0),(1.0,0,0,0,0),(3.4,49,-30,1,0),(5.6,50,-40,1,0),(6.5,41,-44,1,1),(9.1,39,-58,1,1),(10.0,40,-55,1,2),(12.8,43,-38,1,2),(13.6,49,-33,1,0),(15.6,0,0,0,0),(16.0,0,0,0,0)]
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
class Surface(Scene):
    def construct(self):
        t=ValueTracker(0); lo,hi,two,ink=[ManimColor(x) for x in('#C3D5FB' if not DARK else '#24406F',C['one'],C['two'],C['ink'])]
        floor=[Line(ORIGIN,RIGHT).set_stroke(C['rule'],1.3) for _ in range(2*N+2)]
        cells=[(a,b) for a in range(N) for b in range(N) if (a,b) not in((0,0),(N-1,N-1))]
        quads={q:Polygon(ORIGIN,RIGHT,UP,LEFT).set_stroke(C['bg'],1.1) for q in cells}
        dots={p:Dot(radius=.05) for p in DATA[0][0]}
        best=sorted({p for d in DATA for p in d[1]}); stems={p:Line(ORIGIN,UP).set_stroke(C['two'],2.4) for p in best}
        ends=[Dot(radius=.085,color=C['ink']) for _ in range(2)]; names=[tx('Start',size=32,color='soft'),tx('End',size=32,color='soft')]
        cross=VGroup(Line([-.13,-.13,0],[.13,.13,0]),Line([-.13,.13,0],[.13,-.13,0]))
        halo=cross.copy().set_stroke(C['bg'],9); cross.set_stroke(C['ink'],3.6)
        tags=[{p:tx(f'{100*d[2]:.1f}\\%',size=33) for p in d[1]} for d in DATA]
        # Header: the closure on the left and the busiest points on the right
        y=3.42; heads=[]
        for k,d in zip(STATES,DATA):
            left=tx(f'Closed $({k[0]},{k[1]})$' if k else 'No closure'); base(left.move_to([-3.05 if k else -3.45,0,0],aligned_edge=LEFT),y)
            mark=VGroup(Line([-.1,-.1,0],[.1,.1,0]),Line([-.1,.1,0],[.1,-.1,0])).set_stroke(C['ink'],3).move_to([-3.33,y+.12,0]) if k else VMobject()
            q=d[1]; right=tx('Busiest '+' and '.join(f'$({a},{b})$' for a,b in q)); base(right.move_to([3.45,0,0],aligned_edge=RIGHT),y)
            dot=Dot([right.get_left()[0]-.24,y+.12,0],radius=.1,color=C['two']); heads.append(VGroup(left,mark,right,dot))
        cap=base(tx('A higher point means a larger share of the routes',size=33,color='soft'),-3.74)
        solid=Group(); front=Group(); holder=Mobject()
        self.add(holder,*floor,solid,front,*names,*heads,cap)
        def upd(_):
            tilt,turn,rise,i,j,e=at(min(t.get_value(),TOTAL)); P=view(tilt,turn); A,B=DATA[i],DATA[j]
            z={p:(A[0][p]*(1-e)+B[0][p]*e) for p in dots}; hot={p:(p in A[1])*(1-e)+(p in B[1])*e for p in dots}; Z={p:z[p]*rise for p in z}
            for n in range(N+1):
                floor[2*n].put_start_and_end_on(P(n,0)[0],P(n,N)[0]); floor[2*n+1].put_start_and_end_on(P(0,n)[0],P(N,n)[0])
            def tint(v): return interpolate_color(lo,hi,min(1,(v/.5)**.8))
            gu,gv=cos(radians(turn)),sin(radians(turn))
            def light(col,h):  # shade each face by the angle between it and a light on the left
                dx=(h[1]+h[2]-h[0]-h[3])/2*TOP/(2*S/N); dy=(h[2]+h[3]-h[0]-h[1])/2*TOP/(2*S/N); size=sqrt(1+dx*dx+dy*dy)
                nx,ny=-(dx*gu-dy*gv)/size,-(dx*gv+dy*gu)/size; s=.8/size-.48*nx+.36*ny-.8
                return interpolate_color(col,WHITE if s>0 else ManimColor('#0A1A3F' if DARK else '#0A2E9C'),min(.5,abs(s)*(.45 if s>0 else .55)))
            order=[]
            for (a,b),q in quads.items():
                c=[(a,b),(a+1,b),(a+1,b+1),(a,b+1)]; w=[P(*p,Z[p]) for p in c]; q.set_points_as_corners([*[x[0] for x in w],w[0][0]])
                q.set_fill(light(tint(sum(z[p] for p in c)/4),[Z[p] for p in c]),.93); q.set_stroke(C['bg'],1.1); order.append((sum(P(*p)[1] for p in c)/4,q))
            for p,d in dots.items():
                x,_=P(*p,Z[p]); h=hot[p]; col=interpolate_color(interpolate_color(hi,ink,.25),two,h); d.set(width=2*(.043+.082*h)).move_to(x).set_fill(col,1).set_stroke(C['bg'],1.2*h)
                order.append((P(*p)[1]-.02-S/N,d))
            for p,s in stems.items():
                s.put_start_and_end_on(P(*p)[0],P(*p,Z[p]+1e-3)[0]+UP*1e-3).set_stroke(opacity=hot[p]*rise*.9); order.append((P(*p)[1]-.01-S/N,s))
            order.sort(key=lambda o:-o[0]); solid.submobjects=[o[1] for o in order]
            k=STATES[j] or STATES[i]; show=(1-e)*(i>0)+e*(j>0)
            if k:
                pi,pj=(P(*(STATES[i] or k))[0],P(*(STATES[j] or k))[0]); x=pi*(1-e)+pj*e
                for m,wd in((halo,9),(cross,3.6)): m.move_to(x); m.set_stroke(width=wd,opacity=show)
            else: halo.set_stroke(opacity=0); cross.set_stroke(opacity=0)
            tw=1-abs(2*e-1) if i!=j else 0; live=j if e>.5 else i; vis=(1-tw) if i!=j else 1
            for n,g in enumerate(tags):
                for p,m in g.items(): o=vis*(n==live)*min(1,max(0,rise*4-3)); m.move_to(P(*p,Z[p])[0]+UP*.36); m.set_fill(opacity=o); m.set_stroke(C['bg'],7,opacity=o,background=True)
            for n,g in enumerate(heads):
                o=vis*(n==live); g[0].set_opacity(o); g[2].set_opacity(o); g[3].set_opacity(o)
                if STATES[n]: g[1].set_stroke(opacity=o)
            for m,(q,s) in zip(ends,(((0,0),-1),((N,N),1))): m.move_to(P(*q)[0])
            for m,(q,s) in zip(names,(((0,0),-1),((N,N),1))):
                w=min(1,tilt/45); g=radians(-90 if s<0 else 90-180*w); m.move_to(P(*q)[0]+np.array([.5*cos(g),.34*sin(g),0]))
            front.submobjects=[*ends,halo,cross,*[m for g in tags for m in g.values()]]
        holder.add_updater(upd); upd(holder)
        if os.environ.get('AT'): t.set_value(float(os.environ['AT'])); upd(holder); return
        self.play(t.animate.set_value(TOTAL),run_time=TOTAL,rate_func=linear)
