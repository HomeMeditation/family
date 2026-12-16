# Іконка: той самий фон + силует будинку з котячими вушками.
import sys
from PIL import Image, ImageDraw, ImageFilter
bg = Image.open('public/bg.webp').convert('RGB').crop((0,0,1179,1179)).resize((1024,1024), Image.LANCZOS)
K=4; m = Image.new('L',(1024*K,1024*K),0); d = ImageDraw.Draw(m)
p=[(262,770),(262,300),(422,420),(602,420),(762,300),(762,770)]
P=[(x*K,y*K) for x,y in p]; r=34*K
d.polygon(P,fill=255); d.line(P+[P[0],P[1]],fill=255,width=2*r,joint='curve')
for x,y in P: d.ellipse((x-r,y-r,x+r,y+r),fill=255)
d.rounded_rectangle((442*K,600*K,582*K,820*K),radius=70*K,fill=0); d.rectangle((442*K,700*K,582*K,820*K),fill=0)
m=m.resize((1024,1024),Image.LANCZOS)
out=Image.composite(Image.new('RGB',(1024,1024),(236,204,255)),bg,m)
for n,s in (('icon-512',512),('icon-192',192),('apple-touch-icon',180)): out.resize((s,s),Image.LANCZOS).save(f'public/{n}.png')
out.save(sys.argv[1])
