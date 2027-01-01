# 素の釜：16×16アイコン3点（pot / gear / brew）
# 使い方: python3 icons16_m3.py   必要な物: Pillow
# 16×16版の51枚と同じ描き方：共通18色だけ、輪郭は 0b1620 を1px、光は左上、半透明なし
from PIL import Image
import os

H = lambda h: (*[int(h[i:i + 2], 16) for i in (0, 2, 4)], 255)
C = {k: H(v) for k, v in dict(
    n='2b2f45', d='4d5266', g='8b929c', l='c9d0c4', w='f8f1dc', m='7a3440', r='d8504a', o='ff8a70', b='8f6244',
    t='dba062', y='f2c23a', e='2f6f70', T='55b59a', V='5b4a99', s='9ec9f5', v='a88ae0', G='9aad4a', K='0b1620').items()}
INK = C['K']

# 数字は書き出す大きさ。16の倍数でなければ、整数倍に拡大して残りを透明の余白にする（264 = 16×16倍 + 左右上下4px）
# 1文字=1ドット。点は透明。外側の輪郭は outline() が付ける
ART = {
'pot': (576, '''
................
....llllllll....
..wlnnnnnnnnlg..
..wwllllllllgg..
....dddddddd....
.wll.llggggd.gg.
.l.lwwlgggggg.g.
.l.wwllgggggg.g.
.lllwlllgggggdd.
..llllllgggggd..
..lllllggggggd..
...lllggggggd...
....gggggddd....
...lgddddddgd...
...gg......gd...
................'''),
'gear': (264, '''
................
......wlll......
..wl..wlll..ll..
..llwwlllllllg..
...wllllllllg...
...wlllggllll...
.wwlll....lllll.
.llllg....lllll.
.lllll....llllg.
.lllll....llggg.
...lllllllllg...
...llllllllgg...
..lllllllggggg..
..lg..lllg..gg..
......lggg......
................'''),
'brew': (264, '''
................
................
................
...tttttttttt...
.ttVVVVVVVVVVtb.
.tVvvvvvvvvvvVb.
.tVvwwvvvvvvvVb.
.tttvvvvvvvvbbb.
.tttttttttbbbbb.
..tttttbbbbbbb..
...ttbbbbbbbm...
....bbbbbbmm....
.....tbbbbm.....
....tbbbbbbm....
................
................'''),
}

def sprite(text):
    rows = text.split()
    assert len(rows) == 16 and all(len(r) == 16 for r in rows), [len(r) for r in rows]
    im = Image.new('RGBA', (16, 16)); a = im.load()
    for y, r in enumerate(rows):
        for x, c in enumerate(r):
            if c in C: a[x, y] = C[c]
    return im

def outline(im):
    o = im.copy(); a = im.load(); p = o.load()
    for y in range(16):
        for x in range(16):
            if not a[x, y][3] and any(0 <= x + i < 16 and 0 <= y + j < 16 and a[x + i, y + j][3]
                                      for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1))): p[x, y] = INK
    return o

def main(out='.'):
    for d in ('assets/icons', 'native/icons'): os.makedirs(f'{out}/{d}', exist_ok=True)
    for name, (size, text) in ART.items():
        im = outline(sprite(text))
        im.save(f'{out}/native/icons/{name}.png')
        z = size // 16; pad = (size - 16 * z) // 2
        big = Image.new('RGBA', (size, size)); big.paste(im.resize((16 * z, 16 * z), Image.NEAREST), (pad, pad))
        big.save(f'{out}/assets/icons/{name}.png')

if __name__ == '__main__': main()
