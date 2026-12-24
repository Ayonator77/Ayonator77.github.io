# Every closure on the 9-by-9 grid, with exact route counts.
from common import *
from math import comb,sqrt
import bisect
config.frame_width=config.frame_height=8
N=9; U=.62; O=np.array([-N*U/2,-2.72,0]); P=lambda a,b:O+np.array([a*U,b*U,0])
def counts(c,d):
    B={}
    for a in range(N+1):
        for b in range(N+1):
            if (a,b) in((0,0),(N,N)): continue
            f=comb(a+b,a)*comb(2*N-a-b,N-a)
            if a<=c and b<=d: f-=comb(a+b,a)*comb(c+d-a-b,c-a)*comb(2*N-c-d,N-c)
            elif a>=c and b>=d: f-=comb(c+d,c)*comb(a+b-c-d,a-c)*comb(2*N-a-b,N-a)
            B[a,b]=f
    B[c,d]=0; return B,comb(2*N,N)-comb(c+d,c)*comb(2*N-c-d,N-c)
order=[]
for s in range(1,2*N):
    q=[(a,s-a) for a in range(N+1) if 0<=s-a<=N]; order+=q if s%2 else q[::-1]
assert len(order)==98
data=[]
for k in order:
    B,tot=counts(*k); m=max(B.values()); data.append(({p:v/tot for p,v in B.items()},[p for p in B if B[p]==m]))
found=[]; seen=set()
for _,b in data: seen|=set(b); found.append(set(seen))
assert len(seen)==10
SLOW=8; dur=[.62]*SLOW+[max(.1,.5-.06*i) for i in range(98-SLOW)]
start=[0]
for x in dur: start.append(start[-1]+x)
TOTAL=start[-1]
class Closures(Scene):
    def construct(self):
        g=VGroup(*[Line(P(i,0),P(i,N)) for i in range(N+1)],*[Line(P(0,i),P(N,i)) for i in range(N+1)]).set_stroke(C['rule'],1.3)
        ends=VGroup(*[Dot(P(*q),radius=.075,color=C['ink']) for q in((0,0),(N,N))])
        st=tx('Start',size=32,color='soft').next_to(P(0,0),DOWN,buff=.2); en=tx('End',size=32,color='soft').next_to(P(N,N),UP,buff=.17)
        dots={p:Circle(radius=.1).set_fill(C['one'],.3).set_stroke(C['one'],1.4).move_to(P(*p)) for p in data[0][0]}
        rings={p:Circle(radius=.225).set_stroke(C['two'],2).move_to(P(*p)).set_opacity(0) for p in seen}
        def cross(r=.13,w=3.4): return VGroup(Line([-r,-r,0],[r,r,0]),Line([-r,r,0],[r,-r,0])).set_stroke(C['ink'],w)
        pad=Circle(radius=.17).set_fill(C['bg'],1).set_stroke(width=0); X=VGroup(pad,cross())
        # header
        y=3.55; hx=cross(.1,3).move_to([-2.72,y,0]); hc=tx('Closed').next_to([-2.52,y,0],RIGHT,buff=.05)
        hd=Dot([-.02,y,0],radius=.1,color=C['two']); hb=tx('Busiest').next_to([.16,y,0],RIGHT,buff=.05)
        lab=lambda p:f'$({p[0]},{p[1]})$'
        cl=tx(*[lab(k) for k in order],color='soft')
        for m in cl: m.next_to(hc,RIGHT,buff=.18)
        sets=[]; 
        for _,b in data:
            if b not in sets: sets.append(b)
        bl=VGroup(*[tx(r'\mbox{'+' and '.join(lab(p) for p in b)+'}',color='soft') for b in sets])
        for m in bl: m.next_to(hb,RIGHT,buff=.18)
        for m in (*cl,*bl): m.align_to(hc,UP).shift(DOWN*(m.get_center()[1]-hc.get_center()[1])) 
        cap=[tx('Closures checked:',size=33),tx('Busiest points found:',size=33)]
        nums=tx(*[str(i) for i in range(1,99)],size=33,color='soft'); nf=tx(*[str(i) for i in range(1,11)],size=33,color='two')
        for q,ms,x in((cap[0],nums,-3.55),(cap[1],nf,.32)):
            base(q.move_to([x,0,0],aligned_edge=LEFT),-3.68)
            for m in ms: base(m.next_to(q,RIGHT,buff=.15),-3.68)
        labels=VGroup(*cl,*bl,*nums,*nf)
        t=ValueTracker(0); shown=[None]
        # The updating object comes first, because Manim freezes whatever is drawn before it.
        holder=Mobject(); self.add(holder,labels,g,*dots.values(),*rings.values(),ends,st,en,X,hx,hc,hd,hb,*cap)
        def upd(h):
            v=min(t.get_value(),TOTAL-1e-6); i=bisect.bisect_right(start,v)-1; f=(v-start[i])/dur[i]
            mv=min(.3,dur[i]*.6)/dur[i]; e=smooth(min(1,f/mv)) if i else 1; j=max(i-1,0)
            A,B=data[j][0],data[i][0]; bi=data[i][1]; bj=data[j][1]; done=t.get_value()>=TOTAL
            fade=min(1,max(0,(t.get_value()-TOTAL)/.6))
            for p,d in dots.items():
                s=A[p]*(1-e)+B[p]*e; h_=(p in bj)*(1-e)+(p in bi)*e
                if done: h_=max(h_*(1),fade*(p in seen))
                d.set(width=max(.004,2*.265*sqrt(s))) if not done else d.set(width=max(.004,2*.265*sqrt(s))*(1-fade)+2*(.2 if p in seen else .265*sqrt(s)*.6)*fade)
                col=interpolate_color(ManimColor(C['one']),ManimColor(C['two']),h_)
                d.set_fill(col,(.3+.7*h_)*(1-.6*fade*(p not in seen))).set_stroke(interpolate_color(col,ManimColor(C['ink']),h_),1.4,opacity=1-.6*fade*(p not in seen))
            for p,r in rings.items(): r.set_stroke(opacity=(.75*(p in found[i])*(e if p not in found[j] else 1))*(1-fade))
            X.move_to(P(*order[j])*(1-e)+P(*order[i])*e); X.set_opacity(1-fade); pad.set_fill(C['bg'],1-fade); pad.set_stroke(opacity=0)
            key=(i,done)
            if shown[0]!=key:
                shown[0]=key; on=[nums[i],nf[len(found[i])-1]]+([] if done else [cl[i],bl[sets.index(bi)]])
                labels.set_opacity(0); [m.set_opacity(1) for m in on]
        holder.add_updater(upd); upd(holder)
        if os.environ.get('STILL'): t.set_value(start[order.index((5,4))+1]-1e-4); upd(holder); return
        self.play(t.animate.set_value(TOTAL),run_time=TOTAL,rate_func=linear)
        endt=tx('The busiest point is always one of these ten.').move_to([0,y,0])
        self.play(t.animate.set_value(TOTAL+.6),FadeOut(hx,hc,hd,hb,rate_func=lambda a:min(1,2*a)),FadeIn(endt,rate_func=lambda a:max(0,2*a-1)),run_time=.6)
        self.wait(2.6)
