# Іконка: будиночок із котячими вушками на денному небі застосунку.
import sys
from PIL import Image, ImageDraw
N=1024; stops=[(0,(72,117,122)),(.5,(150,166,160)),(1,(232,170,150))]
bg=Image.new('RGB',(1,N))
for y in range(N):
    t=y/(N-1); a,b=next((p,q) for p,q in zip(stops,stops[1:]) if t<=q[0]); k=(t-a[0])/(b[0]-a[0])
    bg.putpixel((0,y),tuple(round(u+(v-u)*k) for u,v in zip(a[1],b[1])))
bg=bg.resize((N,N))
K=4; m=Image.new('L',(N*K,N*K),0); d=ImageDraw.Draw(m)
P=[(x*K,y*K) for x,y in [(262,770),(262,300),(422,420),(602,420),(762,300),(762,770)]]; r=34*K
d.polygon(P,fill=255); d.line(P+[P[0],P[1]],fill=255,width=2*r,joint='curve')
for x,y in P: d.ellipse((x-r,y-r,x+r,y+r),fill=255)
door=Image.new('L',(N*K,N*K),0); e=ImageDraw.Draw(door)
e.rounded_rectangle((442*K,600*K,582*K,900*K),radius=70*K,fill=255); e.rectangle((0,804*K,N*K,N*K),fill=0)
out=Image.composite(Image.new('RGB',(N,N),(255,246,234)),bg,m.resize((N,N),Image.LANCZOS))
out=Image.composite(Image.new('RGB',(N,N),(240,166,104)),out,door.resize((N,N),Image.LANCZOS))
for n,s in (('icon-512',512),('icon-192',192),('apple-touch-icon',180)): out.resize((s,s),Image.LANCZOS).save(f'public/{n}.png')
if len(sys.argv)>1: out.save(sys.argv[1])
