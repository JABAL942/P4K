# Turns renders and photos into site files. Usage: pack.py film|prod|spin|photos
import sys,os,glob,numpy as np
from PIL import Image,ImageFilter
from concurrent.futures import ThreadPoolExecutor
C='/tmp/claude-0/s/978850542632/scratchpad/cine/';P=os.environ.get('OUT','/home/user/P4K/public/')
os.makedirs(P+'film',exist_ok=True)
A=lambda im:np.asarray(im.convert('RGB'),np.float32)/255
I=lambda a:Image.fromarray((np.clip(a,0,1)*255+.5).astype('uint8'))
def finish(a,vig=.22,bloom=.10):
    """Soft glow around highlights, gentle vignette, a little more contrast."""
    h,w=a.shape[:2];b=A(I(np.clip(a-.62,0,1)*2).filter(ImageFilter.GaussianBlur(w/70)));a=1-(1-a)*(1-b*bloom)
    y,x=np.mgrid[-1:1:h*1j,-1:1:w*1j];a=a*(1-vig*np.clip((x*x*.8+y*y*.9)-.35,0,1))[...,None];return a+(a-.5)*.09*np.clip(1-np.abs(a-.5)*1.4,0,1)*1.0
def film():
    def one(p):
        f=int(os.path.basename(p)[:2]);im=Image.open(p);a=A(im);w,h=im.size
        k=I(finish(a));k.save(f'{P}film/w{f:02d}.webp',quality=82 if f%16==0 else 76,method=5);k.crop((round(w*.405),0,round(w*.905),h)).save(f'{P}film/n{f:02d}.webp',quality=80 if f%16==0 else 74,method=5)
        t=f'{C}rtl/{f:02d}.txt'
        if os.path.exists(t):
            b=Image.open(f'{C}rtl/{f:02d}.png').resize((w,h),3);x0,y0,x1,y1=[float(v) for v in open(t).read().split()];m=Image.new('L',(w,h),0);e=12;m.paste(255,(0 if x0<=0 else round(x0*w)+e,0 if y0<=0 else round(y0*h)+e,w if x1>=1 else round(x1*w)-e,h if y1>=1 else round(y1*h)-e));m=m.filter(ImageFilter.GaussianBlur(5));a=A(Image.composite(b.convert('RGB'),im.convert('RGB'),m))
            I(finish(a)).save(f'{P}film/r{f:02d}.webp',quality=82 if f%16==0 else 76,method=5)
        elif f<=26 or f>=70: k.save(f'{P}film/r{f:02d}.webp',quality=76,method=5)
    with ThreadPoolExecutor(3) as x: list(x.map(one,sorted(glob.glob(C+'film/*.png'))))
    g=Image.new('L',(1800,1008))
    for f in range(81): g.paste(Image.open(f'{C}depth/{f:02d}.png').convert('L').filter(ImageFilter.GaussianBlur(2.2)),(f%9*200,f//9*112))
    g.convert('RGB').save(P+'film/depth.webp',quality=82,method=5)
MAP={}
def prod():
    for p in glob.glob(C+'prod/*.ok'): n=os.path.basename(p)[:-3];I(finish(A(Image.open(p[:-2]+'png')),.3)).save(f'{P}img/{n}.webp',quality=86,method=5);print(n,end=' ')
def spin():
    """36 rendered angles, motion-interpolated to 72 and laid out 9 x 8."""
    import subprocess,shutil
    for n in {os.path.basename(p).rsplit('-',1)[0] for p in glob.glob(C+'spin/*.png')}:
        d=f'{C}spin72/{n}/';shutil.rmtree(d,ignore_errors=True);os.makedirs(d)
        subprocess.run(['ffmpeg','-y','-v','error','-stream_loop','2','-framerate','10','-i',f'{C}spin/{n}-%02d.png','-vf','minterpolate=fps=20:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1','-start_number','0',d+'%03d.png'],check=True)
        g=Image.new('RGB',(9*420,8*525))
        for i in range(72): g.paste(I(finish(A(Image.open(f'{d}{i+72:03d}.png').resize((420,525),3)),.3)),(i%9*420,i//9*525))
        g.save(f'{P}img/spin-{n}.webp',quality=78,method=5);print(n,end=' ')
def loops():
    """Floating scenes: 48 rendered moments become an 8 second, 30 fps seamless clip."""
    import subprocess,shutil
    for q in range(6):
        if len(sys.argv)>2 and str(q) not in sys.argv[2]: continue
        if not os.path.exists(f'{C}fly{q}/47.png'): print('short',q);continue
        J=[]
        for v in (['w','r'] if q in (0,1,5) else ['w']):
            d=f'{C}lp/{v}{q}/';shutil.rmtree(d,ignore_errors=True);os.makedirs(d)
            for f in range(48):
                im=Image.open(f'{C}fly{q}/{f:02d}.png').convert('RGB')
                if v=='r': im=patched(im,f'{C}fly{q}r/{f:02d}')
                k=I(finish(A(im)));k.save(f'{d}{f:02d}.png')
                if f==0: k.save(f'{P}film/{v}{q*16:02d}.webp',quality=84,method=5)
                if f==0 and v=='w': k.crop(CROP(k)).save(f'{P}film/n{q*16:02d}.webp',quality=82,method=5)
            mi='minterpolate=fps=30:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1,trim=start=8:end=16,setpts=PTS-STARTPTS'
            for o,fl,crf in ([('w','',23),('n',',crop=640:720:518:0',22)] if v=='w' else [('r','',23)]):
                J.append(['ffmpeg','-y','-v','error','-stream_loop','2','-framerate','6','-i',d+'%02d.png','-vf',mi+fl,'-an','-c:v','libx264','-preset','slow','-crf',str(crf),'-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart',f'{P}film/loop-{o}{q}.mp4'])
        for r in [subprocess.Popen(j) for j in J]: assert r.wait()==0
        print('loop',q,flush=True)
def depth():
    """81 depth pictures in one 9 x 9 sheet. Softer where the camera rests, because things float there."""
    g=Image.new('L',(1800,1008))
    for f in range(81): u=min(f%16,16-f%16);g.paste(Image.open(f'{C}depth2/{f:02d}.png').convert('L').filter(ImageFilter.GaussianBlur({0:5,1:4}.get(u,2.6))),(f%9*200,f//9*112))
    g.convert('RGB').save(P+'film/depth.webp',quality=82,method=5)
def CROP(k): return (518,0,1158,720)
def patched(im,base):
    w,h=im.size
    if not os.path.exists(base+'.txt'): return im
    b=Image.open(base+'.png').convert('RGB');x0,y0,x1,y1=[float(v) for v in open(base+'.txt').read().split()];m=Image.new('L',(w,h),0);e=9;m.paste(255,(0 if x0<=0 else round(x0*w)+e,0 if y0<=0 else round(y0*h)+e,w if x1>=1 else round(x1*w)-e,h if y1>=1 else round(y1*h)-e));return Image.composite(b,im,m.filter(ImageFilter.GaussianBlur(4)))
def move():
    """Camera moves between the scenes."""
    for p in sorted(glob.glob(C+'move/*.png')):
        f=int(os.path.basename(p)[:2]);im=Image.open(p).convert('RGB');k=I(finish(A(im)));k.save(f'{P}film/w{f:02d}.webp',quality=76,method=5);k.crop(CROP(k)).save(f'{P}film/n{f:02d}.webp',quality=74,method=5)
        if f<=26 or f>=70: I(finish(A(patched(im,f'{C}mover/{f:02d}')))).save(f'{P}film/r{f:02d}.webp',quality=76,method=5)
def grade(src,dst,target=.30):
    """One look for every photograph: deeper, warmer light, faint green shadows, soft edges."""
    a=A(Image.open(src));lum=a@np.array([.3,.59,.11],np.float32);m=float(lum.mean());g=np.clip(np.log(target)/np.log(max(m,.05)),.92,2.1);a=a**g
    l=(a@np.array([.3,.59,.11],np.float32))[...,None];a=l+(a-l)*.80;sh=np.clip(1-l*2.2,0,1);hi=np.clip(l*1.6-.5,0,1);a=a+sh*np.array([-.006,.010,.002],np.float32)*1.4;a=a*(1+hi*np.array([.025,.0,-.075],np.float32));a=a*a*(3-2*a)*.42+a*.58
    I(finish(a,.42,.14)).save(dst,quality=84,method=5)
if __name__=='__main__': globals()[sys.argv[1]]()
