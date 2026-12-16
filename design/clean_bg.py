# Прибирає зі знімка екрана написи й малюнки, лишає тільки градієнт.
import sys, numpy as np
from PIL import Image, ImageFilter
src, out = sys.argv[1:3]
im = np.asarray(Image.open(src).convert('RGB')).astype(np.float64)
H, W, _ = im.shape
mask = np.ones((H, W))
for x0,y0,x1,y1 in [(130,50,300,125),(825,50,1100,125),(440,460,735,540),(460,1160,720,1280),(360,2495,820,2556)]:
    mask[y0:y1, x0:x1] = 0
# зменшення з вагами, потім гармонійне заповнення дірок
s = 9; h, w = H//s, W//s
def down(a): return a[:h*s,:w*s].reshape(h,s,w,s).mean((1,3))
m = down(mask); ok = m > .999
small = np.stack([down(im[...,c]) for c in range(3)], -1)
fill = small.copy(); fill[~ok] = small[ok].mean(0)
for _ in range(6000):
    p = np.pad(fill, ((1,1),(1,1),(0,0)), 'edge')
    avg = (p[:-2,1:-1]+p[2:,1:-1]+p[1:-1,:-2]+p[1:-1,2:])/4
    fill[~ok] = avg[~ok]
# плавне збільшення у float, щоб не було смуг, + дрібне зерно
TW, TH = 1179, 2556
ch = []
for c in range(3):
    f = Image.fromarray(fill[...,c].astype(np.float32), 'F').filter(ImageFilter.GaussianBlur(0)) if False else Image.fromarray(fill[...,c].astype(np.float32))
    ch.append(np.asarray(f.resize((TW,TH), Image.BICUBIC)))
res = np.stack(ch, -1)
rng = np.random.default_rng(7)
res += rng.uniform(-.9,.9,(TH,TW,1))
Image.fromarray(np.clip(np.rint(res),0,255).astype(np.uint8)).save(out, quality=90)
