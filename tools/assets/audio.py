# 素の釜：効果音（チップチューン風）。使い方: python3 audio.py → full/assets/sfx/ に書き出す（numpy と ffmpeg が必要）
# brew は audio_m3.py の音を使う（ここで作る brew は登録していない）
import numpy as np, subprocess, os, wave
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
SFX={
 'break':mix(.6,(0,noise(.25,3,2),.9),(0,tone(600,.2,'sq',90),.5),(.07,noise(.18,8,2),.6),(.15,noise(.12,2,3),.4)),
 'craft':mix(1,(0,bubbles(.5,7,200,500),.8),(.5,tone(300,.12,'sq',900),.5),(.62,arp([84,88,91,96],.06,.38,ring=.2),.7)),
 'relic':mix(1.8,(0,arp([60,64,67,71,72,76,79,83],.1,1.2),.6),(.85,tone(m(84),.95,'sin',p=2),.6),(.85,tone(m(91),.95,'sin',p=2),.35)),
 'brew':mix(2,(0,noise(2,1,0,60,.8),.25),(0,bubbles(2,26,90,300),.9),(0,tone(50,2,'tri',80,.3,1.2),.35)),
 'reforge':mix(1,(0,tone(1250,.2,'tri'),.6),(0,noise(.04),.7),(.22,tone(1250,.2,'tri'),.6),(.22,noise(.04),.7),(.42,tone(600,.58,'sin',1900,1.2),.5)),
 'repair':mix(.4,(0,tone(1500,.12,'tri'),.7),(0,noise(.03),.6),(.1,arp([91,96],.07,.3,ring=.2),.5)),
 'slash':mix(.3,(0,noise(.16,1,1.5,1,.05),.6),(.09,tone(220,.18,'sq',70),.6),(.09,noise(.08,6),.6)),
 'fire':mix(.5,(0,noise(.5,1,1.2,8,.12),.6),(0,tone(150,.4,'sq',500),.25),(.2,noise(.28,30,2),.3)),
 'magic':mix(.6,(0,tone(300,.6,'sin',1600,1),.5),(0,tone(450,.6,'tri',2400,1),.3),(.1,arp([79,83,86,91,95],.07,.5,ring=.15),.4)),
 'block':mix(.3,(0,tone(140,.22,'tri',60),.9),(0,noise(.07,4,3,6),.6)),
 'thorns':mix(.25,*[(i*.05,tone(2200-i*200,.07,'sq',900),.4) for i in range(3)],(0,noise(.05),.4)),
 'heal':mix(.7,(0,arp([72,76,79,84],.1,.7),.8),(0,bubbles(.6,4,400,700),.25)),
 'hurt':mix(.3,(0,tone(180,.25,'sq',50),.6),(0,noise(.12,12,2),.7)),
 'bite':mix(.4,(0,noise(.1,10,2),.8),(.14,noise(.18,18,2),.9),(.14,tone(500,.15,'sq',150),.3)),
 'roar':mix(1,(0,tone(70,1,'sq',120,.6,.3)*(1+.5*np.sin(2*np.pi*23*t(1))),.5),(0,noise(1,40,.8,4,.3),.35)),
 'tap':mix(.1,(0,tone(700,.07,'tri',350,3,.001),.8)),
 'win':arp([72,76,79,84,79,84],.22,2,ring=.55),
 'lose':mix(2,*[(i*.4,tone(m(n),.8,'tri',m(n)*.97,1.3),.6) for i,n in enumerate([64,62,59,52])]),
}
def write(y,path,peak):
    y=y/np.abs(y).max()*peak; os.makedirs(os.path.dirname(path),exist_ok=True)
    w=wave.open('tmp.wav','wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y*32767).astype('<i2').tobytes()); w.close()
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i','tmp.wav','-b:a','128k',path],check=True); os.remove('tmp.wav')
for n,y in SFX.items():
    y=y.copy(); y[-200:]*=np.linspace(1,0,200); write(y,f'full/assets/sfx/{n}.mp3',.8)
