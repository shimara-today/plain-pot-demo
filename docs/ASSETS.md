# 素材の扱い方と一覧

絵と音の置き場所、登録の手順、必要な物の一覧。生成AIで作る時のプロンプトは [ASSET_PROMPTS.md](ASSET_PROMPTS.md)。

## 仕組み

- 絵は `public/assets/` に置き、`src/assets/manifest.ts` の `ASSETS` に1件ずつ登録する
- **登録した絵から順に、仮素材（色付きの丸と1文字）と入れ替わる。** 一部だけでも動く
- 表示する時に、決まった大きさへ縮める。元の絵の寸法が違っても、画面は崩れない
- 登録には、作者とライセンスが要る。クレジット画面（M4で作る）と、生成AIを使ったことの申告に使う

| 種類 | 今、使えるか |
|---|---|
| 敵、狩人、装備、素材、煮物、初期煮物、出来事の絵 | 使える。登録すれば出る |
| 背景 | まだ。名前だけ用意してある。表示の仕組みは M4 |
| 効果音、BGM | 使える。仮の音30点（効果音28、BGM2）が鳴る |

## 用意してある素材

`.nogit-data/` に、コードで描いた仮の絵と音がある。**Gitには入っていない**ので、別の環境では手元のフォルダを写して使う。**絵は、まだゲームに登録していない。** 音は登録済みで、`public/assets/sfx/` と `bgm/` に写してある。**画面で使う58点のうち10点は、どちらの版にもない**：印3点（`icon_pot`、`icon_gear`、`icon_brew`）、変わり種の印5点（`trait_`）、壺2点（`gear_keepJar`、`gear_oddJar`）。登録するまでは仮の絵が出る。依頼文は [ASSET_PROMPTS.md](ASSET_PROMPTS.md) の「足りない絵」。

| フォルダ | 中身 |
|---|---|
| `kama_assets_all/assets/` | 絵51点、背景3点、効果音18点、BGM2曲。ファイル名は下の一覧と同じ（1点だけ違う。下の注意） |
| `kama_assets_all/native/` | 拡大する前のドット絵（24×24、背景は96×54） |
| `kama_assets_all/promo/` | 紹介用の絵（630×500） |
| `kama_assets_all/scripts/` | 絵と音を作った Python のコード。色は `palette.txt` の18色 |
| `kama_icons_16px_named/` | 同じ51点の、16×16で描いた別の版。`list.csv` にファイル名、説明、キーの対応 |
| `kama_bgm_midi/` | BGM2曲のMIDI。曲を直す時の元 |

後から足した効果音11点（`brew` の作り直しを含む）は `audio_m3.py`（作者の手元にあり、Gitには入っていない）で作った。

どちらのフォルダにも、`ASSETS` にそのまま足せる `manifest_entries.ts` がある。

### 2つの版の違い

| | 24px版（`kama_assets_all`） | 16px版（`kama_icons_16px_named`） |
|---|---|---|
| 見た目 | 細かく、なめらか。初期煮物の印と煮物が見分けやすい | 輪郭が太く、大きめに写る |
| 背景、音 | ある | ない（絵だけ） |
| ファイル名 | 種類ごとのフォルダ。下の一覧と同じ | `icons/` に全部。名前に効果の説明が入る |

キーは同じなので、**登録できるのは1つのキーに1枚だけ**。どちらかに決めるか、キーごとに選ぶ。

両方とも、作業用の写しで51点を登録し、テスト、ビルド、主な画面の表示（PCとスマホの大きさ）を確かめた。どちらも文字との重なりはなく、形は見分けられた。

- 敵は、形と色の記号（オオカミは青い逆三角など）。**動物の絵ではない**ので、本素材に替えるまでのつなぎと考える
- 煮物は、名前の食べ物ではなく、**効果を表す記号**（鱗の軟膏は、盾と下向きの矢印）。左下の黄色い点が★の数

## 登録の手順

24px版を全部入れる場合。

1. 絵を写す。Windows から来た `:Zone.Identifier` というファイルは要らない。背景は、まだ使わないので写さない。音は写してある

   ```sh
   rsync -a --exclude='*Zone.Identifier' --exclude=bg --exclude=sfx --exclude=bgm \
     .nogit-data/kama_assets_all/assets/ public/assets/
   ```

2. ファイル名を直す。大文字はテストで落ちる

   ```sh
   mv public/assets/events/oddPot.png public/assets/events/odd_pot.png
   ```

3. `kama_assets_all/manifest_entries.ts` の、`//` で始まらない51行のうち、`fine_` の3行を除く48行を `ASSETS` に写す（`fine_` は M2.8 で使わなくなった）。`event_oddPot` の `path` を `events/odd_pot.png` に直す（**キーは `event_oddPot` のまま**）
4. `npm run fonts`。登録の文の「自」がフォントになく、そのままではテストが落ちる
5. `npm run check`、続けて `npm run e2e`。撮った画像を目で見る

16px版は、1が `icons/*.png` を `public/assets/icons/` へ写すだけになり、2と、3の直しは要らない。

登録の例：

```ts
{ key: 'enemy_wolf', path: 'enemies/wolf.png', origin: 'free', author: '作者名', license: 'CC BY 3.0', url: 'https://…' },
```

`origin` は、配布されている物が `free`、生成AIで作った物が `ai`、自分で描いた物が `self`。用意してある素材は、Claude が書いたコードで描いた物なので `ai`。

### 音を入れる時

ファイル名は [ASSET_PROMPTS.md](ASSET_PROMPTS.md) の表と同じ。

1. `npm run sounds -- フォルダ` で、長さ、大きさ、前後の無音を測る。今の音と大きく違う物は、先に直す
2. **今ある音の差し替え：** `public/assets/sfx/` か `bgm/` の、同じ名前のファイルに上書きする。作者が変わったら `manifest.ts` の `SOUNDS` も直す
3. **新しい音：** ファイルを置き、`SFX_KEYS` と `SOUNDS` に1行ずつ足して、`fx/sounds.ts` などで鳴らす

   ```ts
   made('sfx_punch', 'sfx/punch.mp3'), // コードで作った音
   { key: 'sfx_punch', path: 'sfx/punch.mp3', origin: 'free', author: '作者名', license: 'CC0', url: 'https://…' },
   ```

4. `npm run fonts`（記録に新しい文字を使った時）、`npm run check`、`npm run verify -- pc_feel phone_feel`

どの出来事でどの音が鳴るかは `src/game/fx/sounds.ts`。

- ブラウザは、最初に画面を押すまで音を鳴らせない。タイトルの曲は、最初に押した時に始まる
- BGMは、終わりと始まりがつながるように作ってある。Chromeで読み込むと、長さは曲の拍数とぴったり同じで、余分な無音はない。**SafariとiPhoneは未確認**。継ぎ目が空くなら、前後の無音を読み込んだ後に切る

## 共通の条件

- 形式はPNG、背景は透過（背景画だけは透過なし）
- 正方形で、絵のまわりの余白は少なめ。寸法は目安で、これより大きくてもよい
- ファイル名は小文字、数字、アンダースコアだけ（テストが調べる）
- **敵と狩人は、1つの入手元か1つの画風でそろえる**
- 画面の地の色は暗い紺（`#0b1620`、札は `#2b2f45`）。暗い色だけの絵は見えにくい
- 商用利用と加工ができるライセンスを選ぶ。作者表示が必要かも確認する

### 確かめること

- スマホの大きさで、何の絵か分かるか
- 暗い紺の上で、輪郭が見えるか
- 小さく表示した物が、ぎざついて見えないか。ドット絵は半端な倍率で縮むので、1マスの大きさが少しそろわない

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
| `gear/spike.png` | トゲの盾 | | | |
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
| `gear/keep_jar.png` | 保存の壺（キーは `gear_keepJar`） | | | |
| `gear/odd_jar.png` | 不思議な壺（キーは `gear_oddJar`） | | | |

革巻きの剣から血の壺までの9つは、合成した後の装備。元の装備と形をそろえ、素材の色を足すと分かりやすい。

### 初期煮物の印（256×256）

戦闘中は小さく表示されるので、形だけで見分けられる物がよい。

| ファイル | 絵 | 作者 | ライセンス | 入手元 |
|---|---|---|---|---|
| `styles/guard.png` | 甲羅の煮しめ | | | |
| `styles/blood.png` | 血のスープ | | | |
| `styles/staff.png` | 霊木の薬湯 | | | |
| `styles/smith.png` | 鉄鍋のおこげ（鎚） | | | |
| `styles/fist.png` | げんこつ団子 | | | |
| `styles/last.png` | 散り花の酒 | | | |

### 素材（256×256）

小さく表示されるので、形と色だけで見分けられる物がよい。

| ファイル | 絵 | 作者 | ライセンス | 入手元 |
|---|---|---|---|---|
| `mats/fang.png` | 牙（白系） | | | |
| `mats/hide.png` | 皮（茶系） | | | |
| `mats/core.png` | 核（赤系） | | | |
| `mats/trait_sharp.png` | 変わり種の印：鋭い | | | |
| `mats/trait_hard.png` | 同：硬い | | | |
| `mats/trait_heal.png` | 同：癒しの | | | |
| `mats/trait_thorn.png` | 同：トゲの | | | |
| `mats/trait_burst.png` | 同：弾ける | | | |

変わり種は、普通の素材の絵の右下に、この印を小さく重ねて表す。以前の `fine_fang` `fine_hide` `fine_core` は使わなくなった。

### 出来事（256×256）

無限煮会の行き先の札と、出来事の画面に出る。

| ファイル | 絵 | 作者 | ライセンス | 入手元 |
|---|---|---|---|---|
| `events/peddler.png` | 行商 | | | |
| `events/spring.png` | 湧き水 | | | |
| `events/forge.png` | 古い鍛冶場 | | | |
| `events/odd_pot.png` | 怪しい鍋 | | | |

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

### 印（256×256）

| ファイル | 絵 | 作者 | ライセンス | 入手元 |
|---|---|---|---|---|
| `icons/gear.png` | 歯車（設定への入口。キーは `icon_gear`） | | | |
| `icons/pot.png` | 大釜（小釜の画面の、できる煮物の見込み。キーは `icon_pot`。約80px） | | | |
| `icons/brew.png` | 煮汁を飲んでいる印（キーは `icon_brew`。約68px） | | | |

### 背景（1920×1080、透過なし）

文字が上に載るので、暗めで模様の少ない物がよい。背景の表示は M4 で作る。

| ファイル | 絵 | 作者 | ライセンス | 入手元 |
|---|---|---|---|---|
| `bg/forest.png` | 夜の森（戦闘） | | | |
| `bg/camp.png` | 野営（小釜） | | | |
| `bg/cauldron.png` | 大釜（結果） | | | |
