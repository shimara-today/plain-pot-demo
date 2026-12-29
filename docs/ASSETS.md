# 必要な絵の一覧

絵が決まったら `public/assets/` の下に置き、`src/assets/manifest.ts` の `ASSETS` に1件ずつ足す。足した絵から順に、仮素材（色付きの丸と文字）と入れ替わる。一部だけでも動く。

生成AIで作る場合のプロンプトは [ASSET_PROMPTS.md](ASSET_PROMPTS.md)。効果音とBGMの分もある。

## 共通の条件

- 形式はPNG、背景は透過（背景画だけは透過なし）
- 正方形で、絵のまわりの余白は少なめ。寸法は目安で、これより大きくてもよい
- ファイル名は小文字とアンダースコアだけ
- **敵と狩人は、1つの入手元か1つの画風でそろえる**
- 画面の地の色は深い緑（`#14302e`、札は `#2b5a55`）。暗い緑や黒だけの絵は見えにくい
- 商用利用と加工ができるライセンスを選ぶ。作者表示が必要かも確認する

## 一覧

作者、ライセンス、入手元は、選んだ時にここへ書いておくと、そのまま登録できる。

### 敵と狩人（512×512）

| ファイル | 絵 | 作者 | ライセンス | 入手元 |
|---|---|---|---|---|
| `enemies/slime.png` | スライム | | | |
| `enemies/wolf.png` | オオカミ | | | |
| `enemies/boar.png` | イノシシ | | | |
| `enemies/turtle.png` | オオガメ | | | |
| `enemies/lizard.png` | 火トカゲ | | | |
| `enemies/dragon.png` | ドラゴン（ボス） | | | |
| `hero.png` | 狩人 | | | |

### 装備（256×256）

| ファイル | 絵 | 作者 | ライセンス | 入手元 |
|---|---|---|---|---|
| `gear/sword.png` | 剣 | | | |
| `gear/shield.png` | 盾 | | | |
| `gear/wand.png` | 杖 | | | |
| `gear/spike.png` | 棘の盾 | | | |
| `gear/flame.png` | 炎の剣 | | | |
| `gear/tonic.png` | 癒しの壺 | | | |
| `gear/fist.png` | 素手 | | | |
| `gear/leather.png` | 革巻きの剣 | | | |
| `gear/flint.png` | 火打ちの剣 | | | |
| `gear/tusk.png` | 牙の盾 | | | |
| `gear/cinder.png` | 熾火の盾 | | | |
| `gear/bone.png` | 骨の杖 | | | |
| `gear/pray.png` | 祈りの杖 | | | |
| `gear/needle.png` | 針山の大盾 | | | |
| `gear/blaze.png` | 炎の大剣 | | | |
| `gear/blood.png` | 血の壺 | | | |

下の9つは合成した後の装備。元の装備と形をそろえ、素材の色を足すと分かりやすい。

### 流儀の印（256×256）

戦闘中は小さく表示されるので、形だけで見分けられる物がよい。

| ファイル | 絵 | 作者 | ライセンス | 入手元 |
|---|---|---|---|---|
| `styles/guard.png` | 盾の流儀 | | | |
| `styles/blood.png` | 血の流儀 | | | |
| `styles/staff.png` | 杖の流儀 | | | |
| `styles/smith.png` | 鍛冶の流儀（鎚） | | | |
| `styles/fist.png` | 拳の流儀 | | | |
| `styles/last.png` | 散り際の流儀 | | | |

### 素材（256×256）

小さく表示されるので、形と色だけで見分けられる物がよい。

| ファイル | 絵 | 作者 | ライセンス | 入手元 |
|---|---|---|---|---|
| `mats/fang.png` | 牙（白系） | | | |
| `mats/hide.png` | 皮（茶系） | | | |
| `mats/core.png` | 核（赤系） | | | |
| `mats/fine_fang.png` | 上質な牙（金色の輝きを足す） | | | |
| `mats/fine_hide.png` | 上質な皮 | | | |
| `mats/fine_core.png` | 上質な核 | | | |

### 出来事（256×256）

追い煮の行き先の札と、出来事の画面に出る。

| ファイル | 絵 | 作者 | ライセンス | 入手元 |
|---|---|---|---|---|
| `events/peddler.png` | 行商 | | | |
| `events/spring.png` | 湧き水 | | | |
| `events/forge.png` | 古い鍛冶場 | | | |
| `events/oddPot.png` | 怪しい鍋 | | | |

### 煮物（256×256）

| ファイル | 絵 | 作者 | ライセンス | 入手元 |
|---|---|---|---|---|
| `relics/fang1.png` | 牙の佃煮 | | | |
| `relics/fang2.png` | 血の腸詰め | | | |
| `relics/fang3.png` | 竜牙酒 | | | |
| `relics/hide1.png` | 皮の煮こごり | | | |
| `relics/hide2.png` | 狩人の弁当 | | | |
| `relics/hide3.png` | 鱗の軟膏 | | | |
| `relics/core1.png` | 火種飴 | | | |
| `relics/core2.png` | 熾火の燻製 | | | |
| `relics/core3.png` | 心臓の丸煮 | | | |
| `relics/mix1.png` | ごった煮 | | | |
| `relics/mix2.png` | 錬金術師の隠し味 | | | |
| `relics/mix3.png` | 賢者の丸薬 | | | |

### 背景（1920×1080、透過なし）

文字が上に載るので、暗めで模様の少ない物がよい。背景の表示は M4 で作る。

| ファイル | 絵 | 作者 | ライセンス | 入手元 |
|---|---|---|---|---|
| `bg/forest.png` | 夜の森（戦闘） | | | |
| `bg/camp.png` | 野営（小釜） | | | |
| `bg/cauldron.png` | 大釜（結果） | | | |
