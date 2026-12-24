# How hard each example pulls on the network, for one scale and for two.
# Two classes: loss = ln(1 + exp(-R d)), so the pull on the margin d is R / (1 + exp(R d)).
from common import *
from math import log,exp
config.frame_height=8.0; config.frame_width=8.0*1500/840
ETA=.4; SX=3.05; SY=2.35; Y0=-1.45
X=lambda d:-1.75+d*SX; loss=lambda d,R:log(1+exp(-R*d)); pull=lambda d,R:R/(1+exp(R*d))
hard=[-1.32,-1.02,-.76,-.5,-.3,-.08,.12,.29]; easy=[.5,.68,.85,1.03,1.2,1.4,1.58,1.78,1.97,2.17]
def effort(R): h=sum(pull(d,1) for d in hard); e=sum(pull(d,R) for d in easy); return h/(h+e)
if __name__=='__main__': print([(R,round(100*effort(R),1)) for R in (1,2,3,5,10)]); raise SystemExit
class Scales(Scene):
    def construct(self):
        ar=dict(stroke_width=1.6,tip_length=.13,buff=0,max_tip_length_to_length_ratio=1,max_stroke_width_to_length_ratio=99)
        axis=VGroup(Arrow([X(-1.5),Y0,0],[X(2.75),Y0,0],**ar),Arrow([X(-1.5),Y0,0],[X(-1.5),3.55,0],**ar)).set_color(C['soft'])
        guide=DashedLine([X(ETA),Y0,0],[X(ETA),3.3,0],dash_length=.1,dashed_ratio=.6).set_stroke(C['soft'],1.6)
        eta=base(tx('$\\eta$',size=42).move_to([X(ETA),0,0]),Y0-.45); mar=base(tx('Margin $\\delta$',size=42,color='soft').move_to([X(-1.0),0,0]),Y0-.45)
        lo=tx('Loss',size=42,color='soft').rotate(PI/2).move_to([X(-1.5)-.42,Y0+2.2,0])
        curve=lambda R,a,b,**k:FunctionGraph(lambda x:Y0+SY*loss((x+1.75)/SX,R),x_range=[X(a),X(b),.03]).set_stroke(**k)
        left=curve(1,-1.45,ETA,color=C['one'],width=3); ghost=DashedVMobject(curve(1,ETA,2.6,color=C['soft'],width=1.6),num_dashes=44)
        right=curve(1,ETA,2.6,color=C['two'],width=3)
        hl=tx('Hard examples',size=42,color='one').move_to([X(-.22),2.75,0]); el=tx('Easy examples',size=42,color='two').move_to([X(1.2),2.75,0])
        rs=[tx('One scale: $R_2=R_1$' if k==1 else f'Two scales: $R_2={k}\\,R_1$',size=42).move_to([X(1.55),1.9,0]) for k in range(1,11)]
        dot=lambda c:Circle(radius=.085).set_fill(C[c],1).set_stroke(C['ink'],1.2)
        dh=[dot('one') for _ in hard]; de=[dot('two') for _ in easy]
        ah=[Arrow(ORIGIN,RIGHT,**ar).set_color(C['one']) for _ in hard]; ae=[Arrow(ORIGIN,RIGHT,**ar).set_color(C['two']) for _ in easy]
        BL,BR,BY=X(-1.5),X(2.75),-3.45; bh=Rectangle(width=1,height=.3).set_fill(C['one'],.85).set_stroke(width=0); be=Rectangle(width=1,height=.3).set_fill(C['two'],.85).set_stroke(width=0)
        tl=base(tx('Share of the training effort',size=42).move_to([BL,0,0],aligned_edge=LEFT),-2.95)
        ph=tx(*[f'Hard {k}\\%' for k in range(50,101)],size=42,color='one'); pe=tx(*[f'Easy {k}\\%' for k in range(0,51)],size=42,color='two')
        for m in pe: base(m.move_to([BR,0,0],aligned_edge=RIGHT),-2.95)
        for m in ph: base(m.move_to([BR-2.35,0,0],aligned_edge=RIGHT),-2.95)
        q=ValueTracker(0); h=Mobject()
        def upd(_):
            R=10**q.get_value(); right.become(curve(R,ETA,2.6,color=C['two'],width=3))
            for d,o,a in zip(hard,dh,ah): self.place(d,1,o,a)
            for d,o,a in zip(easy,de,ae): self.place(d,R,o,a)
            f=effort(R); k=round(100*f); m=BL+(BR-BL)*f
            bh.stretch_to_fit_width(m-BL-.02).move_to([BL,BY,0],aligned_edge=LEFT); be.stretch_to_fit_width(max(.001,BR-m-.02)).move_to([BR,BY,0],aligned_edge=RIGHT)
            for i,o in enumerate(ph): o.set_opacity(float(i+50==k))
            for i,o in enumerate(pe): o.set_opacity(float(i==100-k))
            for i,o in enumerate(rs): o.set_opacity(float(i+1==max(1,min(10,round(R)))))
        h.add_updater(upd); self.add(h,ghost,axis,guide,left,right,*ah,*ae,*dh,*de,eta,mar,lo,hl,el,*rs,bh,be,tl,ph,pe); upd(h)
        self.wait(2.0); self.play(q.animate.set_value(1),run_time=4.5,rate_func=smooth); self.wait(3.2)
    def place(self,d,R,o,a):
        p=np.array([X(d),Y0+SY*loss(d,R),0]); o.move_to(p); L=pull(d,R)*.95
        if L<.04: a.set_opacity(0)
        else: a.set_opacity(1); a.put_start_and_end_on(p,p+RIGHT*(L+.085))
