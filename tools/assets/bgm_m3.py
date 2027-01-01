# 素の釜：BGM 2曲（M3）
# 使い方: python3 bgm_m3.py  → assets/bgm/ と midi/ に書き出す（numpy と ffmpeg が必要。ffmpegがなければwav）
import numpy as np, subprocess, os, shutil, struct, wave

# ---- audio.py と同じ関数 ----
SR=44100; rng=np.random.default_rng(7)
def t(d): return np.arange(int(SR*d))/SR
def noise(d,hold=1,p=3.0,lp=1,a=.002):
    n=int(SR*d); y=np.repeat(rng.uniform(-1,1,n//hold+1),hold)[:n]
    if lp>1: y=np.convolve(y,np.ones(lp)/lp,'same')*lp**.5
    return y*env(n,a,p)
def env(n,a=.005,p=3.0):
    e=(1-np.arange(n)/n)**p; k=max(1,int(SR*a)); e[:k]*=np.linspace(0,1,k); return e
def tone(f,d,kind='sq',f2=None,p=2.0,a=.005):
    x=t(d); fr=np.linspace(f,f2 or f,len(x)); ph=np.cumsum(fr)/SR
    y={'sq':lambda:np.sign(np.sin(2*np.pi*ph))*.6,'tri':lambda:2*np.abs(2*(ph%1)-1)-1,'sin':lambda:np.sin(2*np.pi*ph)}[kind]()
    return y*env(len(x),a,p)
m=lambda n:440*2**((n-69)/12)
LAP=1152
def crc16(d):
    c=0
    for x in d:
        c^=x
        for _ in range(8): c=(c>>1)^0xA001 if c&1 else c>>1
    return c
def mark(path):
    # 前後に足したLAP個ぶんも再生時に切り落とすよう、mp3の頭の目印（LAMEタグの余白の数）を書き直す
    d=bytearray(open(path,'rb').read()); i=d.find(b'Info'); i=i if i>=0 else d.find(b'Xing'); assert i>0
    j=i+120+21; v=int.from_bytes(d[j:j+3],'big'); a,z=(v>>12)+LAP,(v&4095)+LAP; assert a<4096 and z<4096
    d[j:j+3]=((a<<12)|z).to_bytes(3,'big')
    h=d.rfind(b'\xff\xfb',0,i); d[h+190:h+192]=crc16(d[h:h+190]).to_bytes(2,'big'); open(path,'wb').write(d)
def write(y,path,peak,rate='96k'):
    # audio.py の write に、ビットレートの指定、wavの逃げ道、くり返し用の前後の続きを足した
    y=y/np.abs(y).max()*peak; y=np.concatenate([y[-LAP:],y,y[:LAP]]) if shutil.which('ffmpeg') else y; os.makedirs(os.path.dirname(path),exist_ok=True)
    tmp=path[:-4]+('.tmp.wav' if shutil.which('ffmpeg') else '.wav')
    w=wave.open(tmp,'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y*32767).astype('<i2').tobytes()); w.close()
    if shutil.which('ffmpeg'):
        subprocess.run(['ffmpeg','-y','-loglevel','error','-i',tmp,'-b:a',rate,path],check=True); os.remove(tmp); mark(path)

# ---- 音色：三角波・正弦波と弱い倍音 ----
def soft(f,d,parts,a,r,p,kind='sin'):
    """parts={倍音:強さ}。aかけて立ち上がり、最後のrで消える。pが大きいほど早く減る"""
    y=sum(v*tone(f*k,d,kind if k==1 else 'sin',p=p,a=.001) for k,v in parts.items())
    n=len(y); e=np.ones(n); i=min(n,int(SR*a)); j=min(n,int(SR*r))
    e[:i]*=.5-.5*np.cos(np.pi*np.arange(i)/i); e[n-j:]*=.5+.5*np.cos(np.pi*np.arange(1,j+1)/j)
    return y*e
DRONE={1:.62,2:.5,2.004:.16,3:.2,3.004:.1,4:.36,4.006:.14,5:.1,6:.2}   # 2.004などは、ごくゆっくりしたうねり
def pulse(f,d,b=60/72):  # boss：持続音が、拍ごとにゆるく脈を打つ
    y=TIMBRE['drone'](f,d); return y*(.8+.3*np.cos(np.pi*((np.arange(len(y))/SR/b)%1))**2)
TIMBRE={
 'pulse':lambda f,d:pulse(f,d),'grit':lambda f,d:grit(f,d),'crush':lambda f,d:crush(f,d),'scrape':lambda f,d:scrape(f,d),'rise':lambda f,d:rise(f,d),
 'drone':lambda f,d:soft(f,d,DRONE,.3,.6,.12),
 'inner':lambda f,d:soft(f,d,{1:.6,2:.34,3:.12},.3,.8,.9,'tri'),
 'drop': lambda f,d:soft(f,d,{1:.8,2:.32,3:.08},.035,.25,1.7,'tri'),  # hunt：ぽつりと鳴って余韻が残る
 'heavy':lambda f,d:soft(f,d,{1:.7,2:.5,3:.28,4:.16},.07,.3,1.3,'tri'), # boss
 'heart':lambda f,d:soft_drop(f,d),
 'bubble':lambda f,d:tone(f,d,'sin',f*2.1,1.5,.03),
}
# ---- bossの中盤だけに使う、ざらついた音色 ----
def rough(y,hold): return np.repeat(y[::hold],hold)[:len(y)]  # 波を階段状に粗くする
def grit(f,d,b=60/72):   # ひずんだ低音。半拍ごとにうなる
    y=np.tanh(2.6*(tone(f,d,'tri',p=.05)+.5*tone(f*1.006,d,'sq',p=.05)+.5*tone(f*2,d,'sq',p=.05)))
    y=rough(y+.5*noise(d,18,.05)*np.abs(y),14); n=len(y); i=int(SR*.3); j=int(SR*.6)
    y*=.55+.45*np.cos(np.pi*((np.arange(n)/SR/(b/2))%1)/2)**2; y[:i]*=np.linspace(0,1,i); y[-j:]*=np.linspace(1,0,j); return y
def crush(f,d):          # 粗くした矩形波の旋律
    y=np.tanh(1.8*(tone(f,d,'sq',p=1,a=.01)+.6*tone(f*.5,d,'tri',p=1,a=.01)))
    y=rough(y,20)+.12*noise(d,10,1.5); y[-800:]*=np.linspace(1,0,800); return y
def scrape(f,d): return noise(d,9,2.6,4,.004)+.5*tone(190,d,'tri',80,3,.004)   # ザッという打音
def rise(f,d): return noise(d,22,0,6)*np.linspace(0,1,int(SR*d))**2*np.minimum(1,np.arange(int(SR*d))[::-1]/2000)  # せり上がる風
NOISY={'grit','crush','scrape','rise'}
def soft_drop(f,d):  # 心臓の鼓動：音程が少し沈む低い打音と、スマホ用の弱い倍音
    return tone(f*1.25,d,'sin',f*.9,2.2,.03)+.35*tone(f*3.6,d,'sin',f*2.8,3,.03)

# ---- 譜面：(小節, 拍, 音, 長さ[拍], 音色, 強さ)。小節も拍も0から ----
def song(bpm,drones,inner,melody,lead,extra=(),inner_v=.3,lead_v=.5,drone_v=.5,low='drone'):
    b=60/bpm; ev=[]
    bar=0
    turns=[]
    for n,bars in drones:                       # 低い持続音。次の音と0.6秒だけ重ねて途切れさせない
        ev.append((bar*4,n,bars*4+.6/b,low,drone_v)); bar+=bars; turns.append(bar*4)
    assert bar==16
    for br,bt,n,ln in inner: ev.append((br*4+bt,n,ln,'inner',inner_v))
    ms=sorted((br*4+bt,n) for br,row in enumerate(melody) for bt,n in row)
    for i,(s,n) in enumerate(ms):                # 旋律は1音ずつ。次の音の手前で消え終わる
        nx=ms[i+1][0] if i+1<len(ms) else ms[0][0]+64
        end=min(nx,s+3)
        if lead=='heavy': end=min([end]+[x for x in turns if x>s])  # bossは鼓動があるので、低音の替わり目までに消す
        ev.append((s,n,end-s,lead,lead_v))
    return bpm,sorted(ev+list(extra))
def bubbles_at(br,spec): return [(br*4+bt,n,.16*1.0,'bubble',v) for bt,n,v in spec]

HUNT=song(60,[(33,4),(41,2),(36,2),(38,2),(33,2),(41,2),(40,2)],
    [(0,2,52,5.5),(2,3,48,4.5),(4,2,48,5.5),(6,2,43,5.5),(8,2,45,5.5),(10,2,52,5.5),(12,2,48,5.5),(14,2,47,5.5)],
    [[(0,57),(2,60)],[(1,59)],[(0,57),(2,52)],[],
     [(0,60),(2.5,57)],[(1,53)],[(0,55),(2,52)],[],
     [(0,57),(2,62)],[(1,60)],[(0,60),(2,57)],[],
     [(0,57),(3,55)],[(1,53)],[(0,52),(2,55)],[]],'drop',
    bubbles_at(3,[(1,58,.09),(1.4,61,.07),(2.25,56,.08)])+bubbles_at(11,[(1.5,60,.08),(2.1,57,.07)]))
# 鼓動は「ドクン」の2つ打ち。9小節目から間の拍にも弱く入り、13小節目からさらに強くなる
HEART=[e for k in range(32) for v in [.5 if k<16 else .54 if k<24 else .6]
       for e in [(k*2,28,.34,'heart',v),(k*2+.36,28,.4,'heart',v*.6)]+([(k*2+1,28,.4,'heart',v*(.35 if k<24 else .6))] if k>=16 else [])]
BOSS=song(72,[(33,4),(41,2),(40,2),(38,2),(33,2),(38,2),(40,2)],
    [(7,2,52,1.95),(15,2,52,1.95)],
    [[(1,45),(2,46),(3,45)],[(0,48),(2,47)],[(0,45),(1.5,40),(3,45)],[(1,46),(2,45)],
     [(1,48),(3,53)],[(0,52),(2,48)],[(1,52),(2,53),(3,52)],[],
     [(1,45),(2,50),(3,52)],[(0,53),(2,50)],[(1,48),(2,52),(3,57)],[(1,53),(2,52)],
     [(1,53),(2,52),(3,50)],[(0,53),(2,57)],[(1,56),(2,53),(3,52)],[]],'heavy',HEART,lead_v=.6,drone_v=.44,low='pulse')
def noisy_middle(sg):  # 5〜12小節の音色を差し替え、打音を足す
    bpm,ev=sg; out=[]
    for s,n,ln,k,v in ev:
        if 16<=s<48:
            if k=='pulse': k,v='grit',(.31 if s<24 else .33)
            elif k=='heavy' and s>=24: k,v='crush',.36
            elif k=='inner': continue
        out.append((s,n,ln,k,v))
    for br in range(4,12):
        v=.22 if br<6 else .33 if br<8 else .42
        out+=[(br*4+bt,38,.5,'scrape',v*w) for bt,w in (((1,1),(3,1)) if br<8 else ((1,1),(2.5,.5),(3,1)))]
    out+=[(28,45,4,'rise',.34),(46,45,2,'rise',.2)]
    return bpm,sorted(out)
BOSS=noisy_middle(BOSS)
SONGS={'hunt':HUNT,'boss':BOSS}
RMS={'hunt':.045,'boss':.050}
# 音域ごとの増減（Hz, dB）。低音の圧を減らし、少し上を足す。耳の負担を変えたいときはここを直す
EQ=((40,-5),(90,-4),(130,-2),(190,0),(300,2),(600,3),(900,2),(1500,0))

def render(name):
    global rng
    rng=np.random.default_rng(7); bpm,ev=SONGS[name]; b=60/bpm; out=np.zeros(round(SR*b*64)); rough_bus=np.zeros(len(out))
    k=int(SR*2.8); tail=rng.normal(size=k)  # 残響の素。先に作り、音を足しても響きが変わらないようにする
    def add(out,at,y,v):
        i=int(SR*at)%len(out); idx=(np.arange(len(y))+i)%len(out); np.add.at(out,idx,y*v)  # 末尾は頭へ回して継ぎ目をなくす
    for s,n,ln,kind,v in ev: add(rough_bus if kind in NOISY else out,s*b,TIMBRE[kind](m(n),ln*b),v)
    # 余韻と高音の削り。どちらも輪のまま（FFTの巡回）かけるので、継ぎ目ができない
    f=np.fft.rfftfreq(len(out),1/SR)
    ir=np.zeros(len(out)); ir[:k]=tail*np.exp(-np.arange(k)/SR/.55)*np.minimum(1,np.arange(k)/SR/.02)
    IR=np.fft.rfft(ir); IR/=np.sqrt(np.mean(np.abs(IR)**2))
    eq=10**(np.interp(np.log(np.maximum(f,1)),[np.log(h) for h,_ in EQ],[g for _,g in EQ])/20)
    low=1/(1+(f/900)**4); high=eq/(1+(30/np.maximum(f,1e-3))**4); wet=.3/(1+(90/np.maximum(f,1e-3))**4)
    edge=1/(1+(f/1500)**4)  # ざらつきは残し、効果音の高さは控えめに
    return np.fft.irfft((np.fft.rfft(out)*low*(1+wet*IR)+np.fft.rfft(rough_bus)*edge*(1+.5*wet*IR))*high,len(out))

def midi(name,path):
    bpm,ev=SONGS[name]; TPQ=480; kinds=[]; [kinds.append(e[3]) for e in ev if e[3] not in kinds]
    vl=lambda v:(lambda q:bytes([(x|128) for x in q[:-1]]+[q[-1]]))([(v>>s)&127 for s in (21,14,7,0) if v>>s or s==0])
    chunk=lambda d:b'MTrk'+struct.pack('>I',len(d))+d
    end=64*TPQ
    def track(msgs,head=b''):
        d=head; last=0
        for at,_,x in sorted(msgs,key=lambda z:(z[0],z[1])): d+=vl(at-last)+x; last=at
        return chunk(d+vl(end-last)+b'\xff\x2f\x00')
    tr=[track([],b'\x00\xff\x51\x03'+round(6e7/bpm).to_bytes(3,'big')+b'\x00\xff\x58\x04\x04\x02\x18\x08')]
    prog=dict(grit=38,crush=81,scrape=118,rise=122,drone=89,pulse=89,inner=89,drop=11,breath=75,heavy=42,heart=47,bubble=12)
    for c,kd in enumerate(kinds):
        ms=[]
        for s,n,ln,k,v in ev:
            if k!=kd: continue
            a=round(s*TPQ); z=min(end,round((s+(ln if kd not in('drone','pulse','grit') else int(ln)))*TPQ)); vel=int(40+80*v)
            ms+=[(a,1,bytes([0x90|c,n,vel])),(z,0,bytes([0x80|c,n,0]))]
        nm=kd.encode(); tr.append(track(ms,b'\x00\xff\x03'+bytes([len(nm)])+nm+bytes([0,0xC0|c,prog[kd]])))
    os.makedirs(os.path.dirname(path),exist_ok=True)
    open(path,'wb').write(b'MThd'+struct.pack('>IHHH',6,1,len(tr),TPQ)+b''.join(tr))

if __name__=='__main__':
    for n in SONGS:
        y=render(n); write(y,f'assets/bgm/{n}.mp3',np.abs(y).max()*RMS[n]/np.sqrt((y**2).mean())); midi(n,f'midi/{n}.mid'); print(n)
