import os
from manim import *
DARK=os.environ.get('MODE')=='dark'
C=dict(bg='#101114',ink='#F1F2F4',soft='#B4BAC6',rule='#434955',one='#6A9DF4',two='#E08A38',noise='#434956') if DARK else dict(bg='#FFFFFF',ink='#14161C',soft='#4D5360',rule='#C3C8D2',one='#0B4FD6',two='#C75B06',noise='#CFD4DE')
config.background_color=C['bg']
T=TexTemplate(documentclass=r'\documentclass[preview]{standalone}',preamble=r'\usepackage{amsmath}\usepackage{stix2}')
def tx(*s,size=36,color='ink'): return Tex(*s,tex_template=T,font_size=size,color=C[color])
def base(m,y):  # put the first letter of a label on the line at height y
    g=m
    while g.submobjects: g=g.submobjects[0]
    return m.shift(UP*(y-g.get_bottom()[1]))
