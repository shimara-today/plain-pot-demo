# 素の釜：16×16アイコン7点（変わり種の印5点、壺2点）
# 使い方: python3 icons16_traits.py   必要な物: Pillow
# icons16_m3.py と同じ描き方：共通18色だけ、輪郭は 0b1620 を1ドット、光は左上、半透明なし
from PIL import Image
import os

H = lambda h: (*[int(h[i:i + 2], 16) for i in (0, 2, 4)], 255)
C = {k: H(v) for k, v in dict(
    n='2b2f45', d='4d5266', g='8b929c', l='c9d0c4', w='f8f1dc', m='7a3440', r='d8504a', o='ff8a70', b='8f6244',
    t='dba062', y='f2c23a', e='2f6f70', T='55b59a', V='5b4a99', s='9ec9f5', v='a88ae0', G='9aad4a', K='0b1620').items()}
INK = C['K']
SIZE = 256

# 変わり種の印：丸い地（# = 地の色、% = 右下の影）に、K（輪郭の色）を主にした記号を1つ
DISC = '''
................
.....######.....
...##########...
..############..
..############..
.##############.
.##############.
.##############.
.##############.
.#############%.
.#############%.
..############%.
..###########%..
...########%%...
.....%%%%%%.....
................'''
# 記号は12×12。丸い地の (2,2) から置く
TRAITS = {
'trait_sharp': ('o', 'r', '''
............
..........K.
........wKK.
.......wKKK.
.....wwKKK..
....wKKKKK..
...wKKKKK...
..wKKKKKK...
.wKKKKKK....
.KKKKKK.....
..KKK.......
............'''),
'trait_hard': ('s', 'g', '''
.....KK.....
...KKwwKK...
.KKwwwwwwKK.
.KwwwwwwwwK.
.KggwwwwddK.
.KggggddddK.
.KggggddddK.
.KggggddddK.
.KggggddddK.
.KKgggdddKK.
...KKgdKK...
.....KK.....'''),
'trait_heal': ('G', 'e', '''
............
..KKK..KKK..
.KKKKKKKKKK.
.KK#KKKKKKK.
.KK#KKKKKKK.
.KKKKKKKKKK.
..KKKKKKKK..
...KKKKKK...
....KKKK....
.....KK.....
............
............'''),
'trait_thorn': ('T', 'e', '''
............
.....KK.....
.....KK.....
....KKKK....
.K..KKKK..K.
.K..KKKK..K.
KK.KKKKKK.KK
KK.KKKKKK.KK
KKKKKKKKKKKK
............
............
............'''),
'trait_burst': ('y', 't', '''
.....KK.....
.K...KK...K.
.KKK.KK.KKK.
..KKKKKKKK..
..KKKrrKKK..
KKKKrrrrKKKK
KKKKrrrrKKKK
..KKKrrKKK..
..KKKKKKKK..
.KKK.KK.KKK.
.K...KK...K.
.....KK.....'''),
}
JARS = {
'keep_jar': '''
................
.....tbbbbm.....
....tbbbbbbm....
....tbbbbbbm....
....wwlllllg....
...tbbbbblbbm...
....mmmmmlmm....
....ttttttbb....
....twttttbb....
....twttttbb....
....ttttttbb....
....ttttttbb....
....tttttbbb....
....ttttbbbb....
.....ttbbbb.....
................''',
'odd_jar': '''
................
......vvvvvv....
......VnnnnV....
.......vvVV.....
......vvvV......
....vvvvvvVVVV..
...vwvvvvvvvVVV.
..vwvwwwwvvvvVV.
..vvwwKKwwvvvVV.
.vvvwKKKKwvvVV..
.vvvwKKKKwvVV...
.vvvwwKKwwvVV...
..vvvwwwwvvVV...
..VvvvvvvvVV....
...VVVVVVVV.....
................''',
}

def sprite(text):
    rows = text.split()
    assert len(rows) == 16 and all(len(r) == 16 for r in rows), [len(r) for r in rows]
    im = Image.new('RGBA', (16, 16)); a = im.load()
    for y, r in enumerate(rows):
        for x, c in enumerate(r):
            if c in C: a[x, y] = C[c]
    return im

def trait(face, shade, glyph):
    g = glyph.split(); assert len(g) == 12 and all(len(r) == 12 for r in g), [len(r) for r in g]
    rows = [list(r) for r in DISC.split()]
    for y, r in enumerate(g):
        for x, c in enumerate(r):
            if c in C: rows[y + 2][x + 2] = c
    return sprite('\n'.join(map(''.join, rows)).replace('#', face).replace('%', shade))

def outline(im):
    o = im.copy(); a = im.load(); p = o.load()
    for y in range(16):
        for x in range(16):
            if not a[x, y][3] and any(0 <= x + i < 16 and 0 <= y + j < 16 and a[x + i, y + j][3]
                                      for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1))): p[x, y] = INK
    return o

ICONS = {**{f'mats/{n}': outline(trait(*v)) for n, v in TRAITS.items()},
         **{f'gear/{n}': outline(sprite(t)) for n, t in JARS.items()}}

def main(out='.'):
    for name, im in ICONS.items():
        for root, pic in (('native', im), ('assets', im.resize((SIZE, SIZE), Image.NEAREST))):
            p = f'{out}/{root}/{name}.png'; os.makedirs(os.path.dirname(p), exist_ok=True); pic.save(p)

if __name__ == '__main__': main()
