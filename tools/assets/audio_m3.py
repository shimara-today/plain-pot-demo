# 素の釜：効果音の追加分 11点（M3）
# 使い方: python3 audio_m3.py   → assets/sfx/ に書き出す（numpy と ffmpeg が必要。ffmpegがなければwav）
# 音ごとに乱数の種を固定しているので、1点だけ直してもほかの音は変わらない
import numpy as np, subprocess, os, shutil, wave, zlib

# ---- ここから audio.py と同じ関数 ----
SR=44100; rng=np.random.default_rng(7)
def t(d): return np.arange(int(SR*d))/SR
def env(n,a=.005,p=3.0):
    e=(1-np.arange(n)/n)**p; k=max(1,int(SR*a)); e[:k]*=np.linspace(0,1,k); return e
def tone(f,d,kind='sq',f2=None,p=2.0,a=.005):
    x=t(d); fr=np.linspace(f,f2 or f,len(x)); ph=np.cumsum(fr)/SR
    y={'sq':lambda:np.sign(np.sin(2*np.pi*ph))*.6,'tri':lambda:2*np.abs(2*(ph%1)-1)-1,'sin':lambda:np.sin(2*np.pi*ph)}[kind]()
    return y*env(len(x),a,p)
def noise(d,hold=1,p=3.0,lp=1,a=.002):
    n=int(SR*d); y=np.repeat(rng.uniform(-1,1,n//hold+1),hold)[:n]
    if lp>1: y=np.convolve(y,np.ones(lp)/lp,'same')*lp**.5
    return y*env(n,a,p)
def mix(dur,*parts):
    out=np.zeros(int(SR*dur))
    for at,y,v in parts:
        i=int(SR*at); j=min(len(out),i+len(y)); out[i:j]+=y[:j-i]*v
    return out
m=lambda n:440*2**((n-69)/12)
def bubbles(d,count,lo,hi): return mix(d,*[(rng.uniform(0,d-.1),tone(f:=rng.uniform(lo,hi),.08,'sin',f*2.2,1.5),.6) for _ in range(count)])
def arp(notes,step,dur,kind='tri',ring=.4): return mix(dur,*[(i*step,tone(m(n),ring,kind),.6) for i,n in enumerate(notes)])
# ---- ここまで audio.py と同じ ----

def brew():
    # 0.1秒で煮立つ → 0.8秒へ盛り上がる → 引く。relicの鐘(1047Hz、1568Hz)には触れない高さに収める
    swell=np.interp(t(1),[0,.1,.45,.8,.9,1],[.35,.5,.65,1,.35,0])
    big=lambda at,f:(at,tone(f,.13,'sin',f*2.2,1.3),.75)
    y=mix(1,(0,tone(m(48),1,'tri',m(48)*1.03,.05),.3),(0,tone(m(60),1,'tri',p=.05),.1),
          (0,noise(1,1,0,90,.005),.22),(0,bubbles(1,9,170,250),.5),
          *[big(a,f) for a,f in ((0,180),(.1,215),(.24,175),(.37,235),(.48,190),(.58,250),(.66,205),(.73,235))])
    return y*swell
def punch():
    return mix(.25,(0,tone(360,.16,'tri',130,2,.002),.9),(0,tone(170,.25,'tri',80,1.8,.002),.6),(0,noise(.05,6,3,10,.001),.3),(.01,noise(.06,12,3,8),.2))
def down():
    chips=[(.07+i*.045,tone(f,.07,'tri',f*.6,2,.002),.34-.035*i) for i,f in enumerate((1050,820,900,640,520,400))]
    return mix(.4,(0,tone(620,.13,'sin',170,1.8,.002),.9),(0,noise(.05,4,3,6,.001),.5),(.05,noise(.3,14,2,8),.25),*chips)
def clear():
    notes=((0,67,.3),(.13,71,.3),(.26,74,.54))
    return mix(.8,*[(a,tone(m(n),r,'tri',p=5.5),.5) for a,n,r in notes],*[(a,tone(m(n-12),r,'sin',p=5.5),.12) for a,n,r in notes])
def great():
    hit=lambda f:mix(.2,(0,tone(f,.18,'tri',p=3,a=.002),.6),(0,tone(f*.37,.12,'tri',f*.25,2.5,.002),.5),(0,noise(.035,2,3,3),.22))
    return mix(.6,(0,hit(900),.5),(.17,hit(1050),1),(.25,tone(m(76),.35,'tri',p=1.3),.42),(.3,tone(m(83),.3,'tri',p=1.3),.34),(.3,tone(m(88),.3,'sin',p=1.8),.18))
def drink():
    gulp=lambda f:mix(.14,(0,tone(f*1.3,.05,'sin',f*.8,1,.002),.6),(.035,tone(f*.8,.09,'sin',f*2,1.3),.9),(0,noise(.04,8,2,10),.3))
    return mix(.5,(0,gulp(250),.9),(.14,gulp(280),.9),(.27,tone(m(67),.23,'tri',m(72),1.4,.015),.5),(.27,tone(m(55),.23,'sin',m(60),1.4,.015),.35))
def stuff():
    pot=lambda f,r:mix(r,(0,tone(f,r,'sin',p=2,a=.002),.7),(0,tone(f*2.32,r*.7,'sin',p=3,a=.002),.35),(0,tone(f*3.9,r*.4,'sin',p=3,a=.002),.14),(0,tone(f*.55,.07,'tri',f*.4,2,.002),.5),(0,noise(.02,4,3,5,.001),.14))
    return mix(.35,(0,pot(470,.13),.65),(.09,pot(390,.26),1))
def weaken():
    wob=1+.12*np.sin(2*np.pi*9*t(.4))
    return mix(.4,(0,tone(m(69),.4,'tri',m(54),2.4)*wob,.6),(0,tone(m(62),.4,'sin',m(47),2.4)*wob,.4))
def charge():
    # ラから始まり、解決しないソ#の手前で止まる
    trem=1+.45*np.sin(2*np.pi*(12*t(.6)+12*t(.6)**2)); up=np.interp(t(.6),[0,.5,.57,.6],[.5,1,.9,0])
    return mix(.6,(0,tone(m(45),.6,'sq',m(56),.05),.4),(0,tone(m(45)*1.006,.6,'tri',m(56)*1.006,.05),.5),(0,noise(.6,30,.1,12),.12))*trem*up
def revive():
    beat=mix(.3,(0,tone(190,.14,'tri',75,2.2,.003),1),(.13,tone(150,.14,'tri',65,2.2,.003),.65),(0,noise(.04,10,3,12),.25))
    glow=[(.3+i*.09,tone(m(n),.7-i*.09,'tri',p=1.5,a=.03),v) for i,(n,v) in enumerate(((60,.38),(67,.34),(72,.3),(76,.26)))]
    return mix(1,(0,beat,1),*glow,(.3,tone(m(48),.7,'sin',p=1.5,a=.04),.3))
def title():
    seq=((0,67,.22),(.13,71,.22),(.26,76,.24),(.42,74,.2),(.55,79,.65))
    return mix(1.2,*[(a,tone(m(n),r,'tri',p=1.8),.5) for a,n,r in seq],*[(a,tone(m(n),r,'sq',p=2.5),.12) for a,n,r in seq],
               *[(a,tone(m(n-12),r,'tri',p=1.8),.22) for a,n,r in seq],(.55,tone(m(71),.65,'tri',p=1.8),.28),(.55,tone(m(74),.65,'tri',p=1.8),.24))

SOUNDS=dict(brew=brew,punch=punch,down=down,clear=clear,great=great,drink=drink,stuff=stuff,weaken=weaken,charge=charge,revive=revive,title=title)
PEAK=.8
SEED={'brew':271}  # brewは、relicと重ねても音割れしない種を選んである
def make(name):
    global rng
    rng=np.random.default_rng([SEED.get(name,7),zlib.crc32(name.encode())])
    y=SOUNDS[name](); y[-200:]*=np.linspace(1,0,200)
    return y/np.abs(y).max()
def wav(y,path):
    with wave.open(path,'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y*32767).astype('<i2').tobytes())
def decode(path):
    r=subprocess.run(['ffmpeg','-v','error','-i',path,'-f','f32le','-ac','1','-ar',str(SR),'-'],check=True,capture_output=True)
    return np.frombuffer(r.stdout,'<f4').astype(float)
def save(name,folder='assets/sfx'):
    os.makedirs(folder,exist_ok=True); y=make(name); base=f'{folder}/{name}'
    if not shutil.which('ffmpeg'): wav(y*PEAK,base+'.wav'); return
    g=PEAK; best=None
    for _ in range(8):  # mp3にすると山の高さが少し変わるので、再生時に0.8にいちばん近い物を残す
        wav(y*g,base+'.tmp.wav')
        subprocess.run(['ffmpeg','-y','-loglevel','error','-i',base+'.tmp.wav','-b:a','128k',base+'.mp3'],check=True)
        pk=np.abs(decode(base+'.mp3')).max()
        if best is None or abs(pk-PEAK)<best[0]: best=(abs(pk-PEAK),open(base+'.mp3','rb').read())
        g*=(PEAK/pk)**.7
    open(base+'.mp3','wb').write(best[1]); os.remove(base+'.tmp.wav')
if __name__=='__main__':
    for n in SOUNDS: save(n); print(n)
