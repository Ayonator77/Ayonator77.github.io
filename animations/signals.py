# Real eigenvalues of (1/n) W W^T, recomputed for each frame, as three signals grow.
from common import *
config.frame_height=8.0; config.frame_width=8.0*1500/840
p,n=600,1200; c=p/n; E=(1+c**.5)**2; L=(1-c**.5)**2; FPS=30; RAMP=7.6
rng=np.random.default_rng(int(os.environ.get('SEED','1'))); Z=rng.standard_normal((p,n))
Uq=np.linalg.qr(rng.standard_normal((p,3)))[0]; Vq=np.linalg.qr(rng.standard_normal((n,3)))[0]
Z-=0; END=[2.2,1.84,1.48]; T0=[.0,1.7,3.4]; LEN=4.2
def eig(t):
    th=[END[k]*float(smooth(np.clip((t-T0[k])/LEN,0,1))) for k in range(3)]
    W=Z+(Uq*np.array(th)*n**.5)@Vq.T; return np.linalg.eigvalsh(W@W.T/n)
FR=int(RAMP*FPS)+1; f='eig_%s.npy'%os.environ.get('SEED','1')
if os.path.exists(f): EV=np.load(f)
else: EV=np.array([eig(i/FPS) for i in range(FR)]); np.save(f,EV)
if __name__=='__main__':
    k=(EV>E).sum(1); print('edge',E,'noise max',EV[0].max(),'final',EV[-1][-4:],'count changes',[(i,int(k[i])) for i in range(1,FR) if k[i]!=k[i-1]]); raise SystemExit
SX=1.86; X0=-6.6; Y0=-2.75; X=lambda v:X0+v*SX; BW=.075; bins=np.arange(0,E+BW,BW); HS=5.7
class Signals(Scene):
    def construct(self):
        ax=Line([X0,Y0,0],[7.0,Y0,0]).set_stroke(C['soft'],1.6)
        xs=np.linspace(L,E,240); d=np.sqrt(np.maximum((E-xs)*(xs-L),0))/(2*np.pi*c*xs)
        curve=VMobject().set_points_as_corners([[X(a),Y0+b*HS,0] for a,b in zip(xs,d)]).set_stroke(C['ink'],2.4)
        edge=DashedLine([X(E),Y0,0],[X(E),3.35,0],dash_length=.1,dashed_ratio=.6).set_stroke(C['ink'],1.8)
        el=tx('Marchenko--Pastur edge $\\lambda_+$',size=44,color='soft').next_to([X(E),3.2,0],RIGHT,buff=.18)
        bars=VGroup(*[Rectangle(width=BW*SX*.84,height=.01).set_fill(C['noise'],1).set_stroke(width=0) for _ in bins[:-1]])
        ln=tx('Noise',size=44,color='soft').move_to([X(1.3),Y0-.55,0]); ls=[tx(s,size=44,color='one').move_to([X(5.1),Y0-.55,0]) for s in('1 signal','2 signals','3 signals')]
        nx=tx('Noise: pruned',size=44,color='soft').move_to(ln); sx=tx('Signal: kept',size=44,color='one').move_to(ls[2])
        stems=[VGroup(Line(ORIGIN,UP).set_stroke(C['one'],3.4),Circle(radius=.09).set_fill(C['one'],1).set_stroke(C['ink'],1.2)) for _ in range(3)]
        for m in(ln,nx,sx,*ls): base(m,Y0-.68)
        t=ValueTracker(0); fade=ValueTracker(0); holder=Mobject()
        def upd(m):
            ev=EV[min(FR-1,int(round(t.get_value()*FPS)))]; h,_=np.histogram(ev[ev<=E],bins); a=1-.5*fade.get_value()
            for b,hh,x in zip(bars,h,bins): b.stretch_to_fit_height(max(.004,hh/p/BW*HS)); b.move_to([X(x+BW/2),Y0,0],aligned_edge=DOWN); b.set_fill(C['noise'],a if hh else 0)
            curve.set_stroke(opacity=a); up=ev[ev>E][::-1]
            for k,s in enumerate(stems):
                o=0 if k>=len(up) else min(1,(up[k]-E)/.1); v=up[k] if k<len(up) else E; H=1.9*o
                s[0].put_start_and_end_on([X(v),Y0,0],[X(v),Y0+max(H,.01),0]); s[1].move_to([X(v),Y0+H,0]); s.set_opacity(o)
            [l.set_opacity(float(k==len(up)-1)*(1-fade.get_value())) for k,l in enumerate(ls)]
        holder.add_updater(upd); self.add(holder,bars,curve,ax,edge,el,*stems,ln,*ls); upd(holder)
        self.wait(1.0); self.play(t.animate.set_value(RAMP),run_time=RAMP,rate_func=linear); self.wait(.7)
        self.play(fade.animate.set_value(1),FadeOut(ln),FadeIn(nx),FadeIn(sx),run_time=.7); self.wait(2.4)
