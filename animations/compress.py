import av,sys
from fractions import Fraction
src,dst,crf=sys.argv[1:4]; i=av.open(src); v=i.streams.video[0]; R=round(float(v.average_rate))
o=av.open(dst,'w',options={'movflags':'faststart'}); s=o.add_stream('libx264',rate=R,options={'crf':crf,'preset':'veryslow','tune':'animation'}); s.width,s.height,s.pix_fmt=v.width,v.height,'yuv420p'; s.time_base=s.codec_context.time_base=Fraction(1,R)
for n,f in enumerate(i.decode(video=0)):
    f.pts=n; f.time_base=Fraction(1,R)
    for p in s.encode(f): o.mux(p)
for p in s.encode(): o.mux(p)
o.close()
