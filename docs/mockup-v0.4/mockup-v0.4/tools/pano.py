import numpy as np, sys
from PIL import Image, ImageFilter
W,H=2048,1024; out=sys.argv[1]
rng=np.random.default_rng(7)
x=np.arange(W)/W*2*np.pi
def pnoise(oct_, seed, amp=1.0):
    r=np.random.default_rng(seed); s=np.zeros(W)
    for k in range(1,oct_+1):
        f=int(2**k*0.75)+k; s+=amp/k*np.sin(f*x+r.uniform(0,6.28))
    return s
yy=np.arange(H)[:,None]*np.ones((1,W)); hz=H//2
def grad(top,mid,bot):
    img=np.zeros((H,W,3))
    t=np.clip(yy/hz,0,1)[...,None]
    img[:]=np.array(top)*(1-t)+np.array(mid)*t
    return img
def sky(img,col_top,col_hz):
    t=np.clip(yy/hz,0,1)[...,None]**1.6
    m=(yy<hz)[...,None]
    img[:]=np.where(m,np.array(col_top)*(1-t)+np.array(col_hz)*t,img)
def fill_below(img,ridge,col,shade=0.0):
    m=(yy>=ridge[None,:])
    d=np.clip((yy-ridge[None,:])/200,0,1)[...,None]
    c=np.array(col)*(1-shade*d)
    img[:]=np.where(m[...,None],c,img)
img=np.zeros((H,W,3))
name=out.split('/')[-1]
if 'pier' in name:
    sky(img,(40,48,90),(250,150,90))
    sx=int(W*0.5); dist=np.sqrt(((np.arange(W)[None,:]-sx)/1.0)**2+(yy-(hz-70))**2)
    img+= (np.exp(-dist/60)*255)[...,None]*np.array([1,.85,.6])
    m1=hz-30+pnoise(6,1)*14; fill_below(img,m1,(80,70,100),0)
    sea=yy>=hz
    t=np.clip((yy-hz)/hz,0,1)[...,None]
    seac=np.array((200,120,90))*(1-t)+np.array((20,30,50))*t
    img=np.where(sea[...,None],seac,img)
    streak=np.exp(-np.abs(np.arange(W)[None,:]-sx)/(25+np.maximum(yy-hz,0)*0.6))*(sea)
    waves=(np.sin(yy*0.9+np.sin(np.arange(W)[None,:]*0.05)*3)>0.6)
    img+= (streak*waves*200)[...,None]*np.array([1,.8,.5])
    planks=yy>H*0.78
    pc=np.array((70,50,35))*(1+0.15*np.sin(np.arange(W)[None,:]*0.3))[...,None]
    img=np.where(planks[...,None],pc*np.clip(1.2-(yy-H*.78)/400,0.5,1.2)[...,None],img)
elif 'pond' in name:
    sky(img,(120,150,180),(225,225,210))
    for c in range(18):
        cx=rng.uniform(0,W); cy=rng.uniform(150,hz-120); r=rng.uniform(60,160)
        d=np.sqrt(((np.arange(W)[None,:]-cx+W/2)%W-W/2)**2+((yy-cy)*2.2)**2)
        img+=(np.clip(1-d/r,0,1)**2*60)[...,None]
    tl=hz-60+pnoise(9,3)*25+np.abs(pnoise(12,4))*20
    fill_below(img,tl,(45,70,45),0.3)
    water=(yy>=hz+20)&(yy<hz+260)
    refl=np.flipud(img)[ : , :]
    img=np.where(water[...,None],img*0.0+np.array((60,90,100))+refl*0.25,img)
    grass=yy>=hz+260
    img=np.where(grass[...,None],np.array((70,95,50))*(1-np.clip((yy-hz-260)/400,0,.5))[...,None],img)
    shore=(yy>=hz)&(yy<hz+20); img=np.where(shore[...,None],np.array((90,100,60)),img)
else: # balcony
    sky(img,(30,25,60),(235,120,80))
    m1=hz-80+pnoise(5,9)*30; fill_below(img,m1,(90,60,90),0)
    sk=np.full(W,hz-10.0); i=0
    while i<W:
        w=int(rng.uniform(25,90)); h=rng.uniform(40,170); sk[i:i+w]=hz-h; i+=w+int(rng.uniform(0,8))
    fill_below(img,sk,(28,22,34),0)
    win=(yy>=sk[None,:])&(yy<hz+60)&((np.arange(W)[None,:]%14)<5)&((yy%18)<7)
    lit=rng.random((H,W))<0.004
    lit=np.repeat(np.repeat(rng.random((H//7+1,W//5+1))<0.12,7,0),5,1)[:H,:W]
    img=np.where((win&lit)[...,None],np.array((255,200,120)),img)
    ground=yy>=hz+60; img=np.where(ground[...,None],np.array((30,26,32)),img)
    rail=(yy>hz+40)&(yy<H*0.8)&((np.arange(W)[None,:]%40)<4); img=np.where(rail[...,None],np.array((15,12,15)),img)
    top=(yy>hz+36)&(yy<hz+48); img=np.where(top[...,None],np.array((15,12,15)),img)
    fl=yy>H*0.8; img=np.where(fl[...,None],np.array((95,70,60))*(1+0.1*((np.arange(W)[None,:]//60+yy//60)%2))[...,None],img)
img+=rng.normal(0,6,img.shape)
im=Image.fromarray(np.clip(img,0,255).astype('uint8')).filter(ImageFilter.GaussianBlur(0.8))
im.save(out,quality=86)
