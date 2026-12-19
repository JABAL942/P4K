from PIL import Image, ImageFilter
import numpy as np, colorsys, sys
im = Image.open(sys.argv[1]).convert('RGB'); a = np.asarray(im).astype(np.float32)/255
H, W, _ = a.shape
r,g,b = a[...,0],a[...,1],a[...,2]
mx = a.max(-1); mn = a.min(-1); sat = np.where(mx>0,(mx-mn)/np.maximum(mx,1e-6),0)
# hue (deg)
hue = np.zeros_like(mx)
d = np.maximum(mx-mn,1e-6)
hr = ((g-b)/d)%6; hg=(b-r)/d+2; hb=(r-g)/d+4
hue = np.where(mx==r,hr,np.where(mx==g,hg,hb))*60
yy, xx = np.mgrid[0:H,0:W]
from PIL import ImageDraw
sil = Image.new('L',(W,H),0); ImageDraw.Draw(sil).rounded_rectangle((249,int(sys.argv[3]),769,1302), radius=46, fill=255)
ImageDraw.Draw(sil).rectangle((272,948,772,1236), fill=0)
box = np.asarray(sil)>0
liquid = box & (hue>5)&(hue<45)&(sat>0.55)&(mx>0.06)
m = Image.fromarray((liquid*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(2.5))
mk = np.asarray(m).astype(np.float32)[...,None]/255
lum = (0.3*r+0.59*g+0.11*b)[...,None]
# empty dark glass: keep specular structure, drop the amber body
empty = np.concatenate([lum*0.42+0.035, lum*0.30+0.022, lum*0.24+0.016],-1)
# keep bright highlights (reflections) bright
hl = np.clip((lum-0.55)/0.3,0,1)
empty = empty*(1-hl) + a*hl*0.8
out = a*(1-mk) + empty*mk
Image.fromarray((np.clip(out,0,1)*255).astype(np.uint8)).save(sys.argv[2], quality=90)
Image.fromarray((mk[...,0]*255).astype(np.uint8)).save('mask.png')
