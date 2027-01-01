# 素材の生成プロンプト

画像、効果音、BGMを生成AIで作るためのプロンプト。英語の部分を生成ツールに貼る。

- **画像は、今すぐ差し替えられる**（背景と紹介用の絵を除く）。手順は「差し替え方」
- **効果音とBGMも、今すぐ差し替えられる。** 今は、コードで作った仮の音が鳴る
- **背景は、まだ表示する仕組みがない。** M4で作る。素材だけ先に用意できる
- Claudeにコードで作ってもらう時の依頼文は「Claudeに頼む時の依頼文」
- 既にある無料素材を使う場合も、ファイル名と差し替え方は同じ

## 作る順番

1. 画風を決める。まず `オオカミ` を何枚か作り、気に入った1枚を**見本**にする
2. 敵6体と狩人。見本を参照画像として渡し、画風をそろえる
3. 装備。合成した物は、元の装備の絵を参照画像にする
4. 煮物、素材、初期煮物の印
5. 背景、紹介用の絵、音

## 画像の共通指定

会話型のツールは、最初に1回貼ってから、1件ずつ「被写体」を送る。それ以外は、毎回「共通指定＋被写体」をつないで使う。

```
Game icon for a cozy-dark fantasy hunting and cooking-pot game.
Flat storybook illustration, chunky rounded shapes, thick dark brown outline (#2a0f07),
thin cream outer edge like a sticker, simple two-tone cel shading, warm light from upper left.
One single subject, centered, filling about 85% of a square frame, seen from a slight front three-quarter angle.
Bold silhouette that stays readable when shrunk to 40 pixels. Very few small details.
Plain flat solid magenta (#ff00ff) background, no gradient, no floor, no drop shadow.
No text, no letters, no numbers, no frame, no watermark.
```

除外の指定欄があるツール向け：

```
text, letters, watermark, signature, frame, border, background scenery, floor shadow, photo, 3d render, thin lines, tiny details, multiple objects, cropped
```

- 被写体に桃色や紫を含む物（★印）は、背景の色を `bright green (#00ff00)` に変える。抜く時に色が欠けないようにするため
- 透過の背景を直接出せるツールなら、`Transparent background.` に置き換える

### ほかの画風の候補

画風を変える時は、共通指定の2〜3行目だけを差し替える。

| 画風 | 差し替える文 |
|---|---|
| 版画風（暗い童話） | `Hand-carved woodcut illustration, bold black linework, limited muted palette, rough paper texture inside the shapes only, thin cream outer edge, warm light from upper left.` |
| ドット絵 | `16-bit pixel art, 64x64 pixel grid scaled up with hard edges, limited palette, dark outline, thin cream outer edge, no anti-aliasing.` |

ドット絵にする場合は、拡大してもぼけない設定をコード側に足すので、先に知らせる。

### 今ある絵（ドット絵）にそろえる時の共通指定

手元の16×16の素材に混ぜて使う絵は、上の共通指定の代わりにこれを使う。

```
Single pixel art game icon on a strict 16x16 pixel grid, scaled up with hard square pixels, no anti-aliasing, no blur.
Limited palette: #0b1620 #2b2f45 #4d5266 #8b929c #c9d0c4 #f8f1dc #7a3440 #d8504a #ff8a70 #8f6244 #dba062 #f2c23a #2f6f70 #55b59a #5b4a99 #9ec9f5 #a88ae0 #9aad4a.
Dark one pixel outline, flat colors from the palette only, light from the upper left.
One single subject filling the whole square frame, simple bold silhouette readable at 36 pixels.
Plain flat solid magenta (#ff00ff) background. No glow, no sparkles, no drop shadow, no text, no frame.
```

- **画像生成AIのドット絵は、粒の位置と色の数がそろわない。** 下絵として使い、16×16へ縮めて18色に減らし、手で直す。初めから粒をそろえたいなら、「Claudeに頼む時の依頼文」でコードから描いてもらう

## 被写体

### 狩人と敵（書き出しは512×512）

敵は画面の上に並び、こちらを向く。落とす素材（牙、皮、核）が見て分かる形にしてある。

| ファイル | キー | 被写体 |
|---|---|---|
| `hero.png` | `hero` | `A small hooded hunter in a mint green cloak with a round iron cooking pot strapped to the back, determined eyes, head and shoulders, facing the viewer.` |
| `enemies/slime.png` | `enemy_slime` | `A round teal green slime monster with a glowing red core visible inside its body, two small mischievous eyes, a patch of leathery skin on top.` |
| `enemies/wolf.png` | `enemy_wolf` | `A lean blue grey wolf, head low and growling, oversized white fangs clearly visible.` |
| `enemies/boar.png` | `enemy_boar` | `A stocky brown wild boar with thick armored hide and two curved tusks, head lowered ready to charge.` |
| `enemies/turtle.png` | `enemy_turtle` | `A giant olive green snapping turtle with a heavy mossy rocky shell and a sharp hooked beak, slow and stubborn expression.` |
| `enemies/lizard.png` | `enemy_lizard` | `An orange red fire lizard with a glowing ember crest along its back, forked tongue, small flames at the tail tip.` |
| `enemies/dragon.png` | `enemy_dragon` | `A large crimson dragon, the boss, horns and folded wings, long fangs, smoke from its nostrils, imposing and clearly more detailed than a small monster.` |

### 装備（256×256）

剣は左下から右上へ斜めに置くと、小さくても形が分かる。

| ファイル | キー | 被写体 |
|---|---|---|
| `gear/sword.png` | `gear_sword` | `A simple steel short sword, diagonal, pale silver blade, plain wooden grip.` |
| `gear/shield.png` | `gear_shield` | `A round wooden shield bound with a leather rim and one iron boss, light blue paint.` |
| `gear/wand.png` | `gear_wand` | ★ `A short twisted wooden wand topped with a glowing violet crystal core.` |
| `gear/spike.png` | `gear_spike` | `A teal hide shield studded with several large animal fangs as spikes.` |
| `gear/flame.png` | `gear_flame` | `A sword whose blade is wrapped in orange flames, a red core set in the crossguard, diagonal.` |
| `gear/tonic.png` | `gear_tonic` | ★ `A round clay jar with a leather cover, soft pink healing steam rising from it.` |
| `gear/fist.png` | `gear_fist` | `A clenched fist wrapped in simple cloth bandages.` |

### 合成した装備（256×256）

元の装備の絵を参照画像にして、輪郭を保ったまま素材を足す。

| ファイル | キー | 元 | 被写体 |
|---|---|---|---|
| `gear/leather.png` | `gear_leather` | 剣 | `The same short sword, its grip and lower blade wrapped in thick tan leather straps.` |
| `gear/flint.png` | `gear_flint` | 剣 | `The same short sword with a sharp dark flint edge, bright sparks along the blade.` |
| `gear/tusk.png` | `gear_tusk` | 盾 | `The same round shield with two large boar tusks crossing its front.` |
| `gear/cinder.png` | `gear_cinder` | 盾 | `The same round shield, charred dark with glowing red orange embers in its cracks.` |
| `gear/bone.png` | `gear_bone` | 杖 | `A wand made of pale bone with a small animal skull holding the crystal.` |
| `gear/pray.png` | `gear_pray` | 杖 | `A wand hung with leather prayer strips and wooden beads, soft warm golden glow.` |
| `gear/needle.png` | `gear_needle` | トゲの盾 | `A large teal tower shield bristling with many long sharp spikes like a porcupine.` |
| `gear/blaze.png` | `gear_blaze` | 炎の剣 | `A huge greatsword engulfed in fierce flames, much wider than the flame sword, diagonal.` |
| `gear/blood.png` | `gear_blood` | 癒しの壺 | ★ `The same round jar, now with fang decorations around the rim and deep red liquid brimming over.` |

### 壺（256×256）

中に装備を入れる壺。癒しの壺、血の壺と並ぶので、形で見分けられるようにする。

| ファイル | キー | 被写体 |
|---|---|---|
| `gear/keep_jar.png` | `gear_keepJar` | `A tall clay storage jar tightly covered with a tan hide lid tied by rope, a sword hilt poking out from under the lid.` |
| `gear/odd_jar.png` | `gear_oddJar` | `A mysterious violet glazed jar with an uneven twisted shape and a strange eye pattern, faint glow from its mouth.` |

### 印（256×256）

| ファイル | キー | 被写体 |
|---|---|---|
| `icons/pot.png`（576×576） | `icon_pot` | `One large round iron cauldron seen from the front, thick rim, a handle on each side, short legs, dark empty mouth, pale grey green, no steam, no fire, flat and very simple shape.` |
| `icons/brew.png` | `icon_brew` | `One small round wooden cup filled with glowing violet broth, one steam curl, very simple bold shape.` |
| `icons/gear.png` | `icon_gear` | `One single bold cogwheel, pale grey green, flat and very simple shape.` |

### 素材（256×256）

画面では一番小さい（約36px）。形と色だけで見分けられるようにし、細部は描かない。

| ファイル | キー | 被写体 |
|---|---|---|
| `mats/fang.png` | `mat_fang` | `One single curved ivory fang, very simple shape.` |
| `mats/hide.png` | `mat_hide` | `One single stretched tan animal hide, very simple shape.` |
| `mats/core.png` | `mat_core` | `One single faceted glowing coral red gemstone orb, very simple shape.` |

変わり種は、普通の素材の絵の右下に、次の印を重ねて表す。画面では約20pxなので、丸い地に、太い記号を1つだけ描く。

| ファイル | キー | 被写体 |
|---|---|---|
| `mats/trait_sharp.png` | `trait_sharp` | `A round badge, salmon red, with one bold simple blade tip symbol.` |
| `mats/trait_hard.png` | `trait_hard` | `A round badge, light blue, with one bold simple hexagonal rock symbol.` |
| `mats/trait_heal.png` | `trait_heal` | `A round badge, soft green, with one bold simple heart symbol.` |
| `mats/trait_thorn.png` | `trait_thorn` | `A round badge, teal, with one bold simple thorn symbol.` |
| `mats/trait_burst.png` | `trait_burst` | `A round badge, bright yellow, with one bold simple starburst symbol.` |

### 出来事（256×256）

行き先の札では約90px。

| ファイル | キー | 被写体 |
|---|---|---|
| `events/peddler.png` | `event_peddler` | `A travelling merchant's big backpack overflowing with rolled hides and small pouches, a little lantern hanging from it.` |
| `events/spring.png` | `event_spring` | `A clear blue spring bubbling out between mossy rocks, a few droplets in the air.` |
| `events/forge.png` | `event_forge` | `An old stone forge with a worn anvil and a hammer, faint embers still glowing.` |
| `events/odd_pot.png` | `event_oddPot` | ★ `A suspicious lidded iron pot bubbling with violet steam, lid slightly lifted.` |

### 煮物（256×256）

系統の色（牙はクリーム、皮は茶、核は赤、混ざりは薄紫）を主役にする。★の数が多いほど、装飾と光を増やす。

| ファイル | キー | 系統と★ | 被写体 |
|---|---|---|---|
| `relics/fang1.png` | `relic_fang1` | 牙1 | `A small wooden bowl of dark glazed simmered fangs, glossy soy brown sauce.` |
| `relics/fang2.png` | `relic_fang2` | 牙2 | `A coiled dark red blood sausage tied with twine, two small fangs poking out.` |
| `relics/fang3.png` | `relic_fang3` | 牙3 | `A squat ceramic liquor bottle with a whole dragon fang steeping inside pale golden liquid, faint golden aura.` |
| `relics/hide1.png` | `relic_hide1` | 皮1 | `A wobbly amber block of aspic jelly with slivers of hide set inside, on a small plate.` |
| `relics/hide2.png` | `relic_hide2` | 皮2 | `A hunter's lunch box of woven bamboo, tied with a leather strap, rice balls and dried meat inside.` |
| `relics/hide3.png` | `relic_hide3` | 皮3 | `A round ceramic jar of green bronze ointment with a few scales pressed into the lid, faint glow.` |
| `relics/core1.png` | `relic_core1` | 核1 | `A glowing red orange hard candy on a small wooden stick, warm inner light.` |
| `relics/core2.png` | `relic_core2` | 核2 | `Dark smoked meat strips hanging from an iron ring over glowing embers.` |
| `relics/core3.png` | `relic_core3` | 核3 | `A heart shaped red stew bubbling in a tiny iron pot, intense inner fire, radiant glow.` |
| `relics/mix1.png` | `relic_mix1` | 混ざり1 | ★ `A clay pot overflowing with a mixed hotchpotch stew of odd ingredients, lavender steam.` |
| `relics/mix2.png` | `relic_mix2` | 混ざり2 | ★ `An alchemist's silver spoon holding a drop of swirling lavender seasoning, small rune-like ornaments without letters.` |
| `relics/mix3.png` | `relic_mix3` | 混ざり3 | ★ `A single faceted round medicine pill shifting between lavender, gold and red, radiant halo.` |

### 初期煮物の印（256×256）

戦闘中は約68px。装備の絵と区別できるように、丸い紋章にする。M2.9で名前が食べ物と飲み物になった（甲羅の煮しめ、血のスープなど）。紋章のままでよいか、器に入った料理の絵に替えるかは、絵を選ぶ時に決める。

| ファイル | キー | 被写体 |
|---|---|---|
| `styles/guard.png` | `style_guard` | `A round crest medallion, light blue, with one bold simple shield symbol.` |
| `styles/blood.png` | `style_blood` | `A round crest medallion, deep red, with one bold simple blood drop symbol.` |
| `styles/staff.png` | `style_staff` | ★ `A round crest medallion, violet, with one bold simple star topped staff symbol.` |
| `styles/smith.png` | `style_smith` | `A round crest medallion, steel grey, with one bold simple smithing hammer symbol.` |
| `styles/fist.png` | `style_fist` | `A round crest medallion, sand beige, with one bold simple fist symbol.` |
| `styles/last.png` | `style_last` | `A round crest medallion, amber orange, with one bold simple shattering blade symbol.` |

## 背景（1920×1080、M4で表示を作る）

共通指定は使わず、次の文をそのまま使う。文字と札が上に載るので、暗く、模様を少なくする。今の画面の地の色は `#0b1620` なので、その色に寄せるなら `very dark teal green palette around #14302e` を `very dark navy palette around #0b1620` に変える。

| ファイル | キー | プロンプト |
|---|---|---|
| `bg/forest.png` | `bg_forest` | `Game background, night forest clearing, flat storybook illustration, very dark teal green palette around #14302e, low contrast, soft silhouettes of trees at the left and right edges only, calm empty center, no characters, no text, 16:9.` |
| `bg/camp.png` | `bg_camp` | `Game background, small hunter campsite at night, a little cooking pot over a fire at one edge, flat storybook illustration, very dark teal green palette around #14302e, low contrast, calm empty center, no characters, no text, 16:9.` |
| `bg/cauldron.png` | `bg_cauldron` | `Game background, ancient stone chamber with a huge cauldron silhouette low in the frame, faint warm glow rising, flat storybook illustration, very dark teal green palette around #14302e, low contrast, calm upper area, no characters, no text, 16:9.` |

## 紹介用の絵（itch.ioの表紙、630×500）

ゲーム名の文字は、生成せずに後から載せる（日本語の文字は崩れやすい）。上の3分の1を空けておく。

```
Key art for a fantasy game: a small hooded hunter with an iron pot on the back standing beside a huge bubbling cauldron,
silhouettes of a wolf, a boar and a dragon looming in the dark behind, warm orange glow from the cauldron against deep teal green,
flat storybook illustration with thick dark outlines, empty space in the upper third, no text, no watermark. Aspect ratio 63:50.
```

## 効果音

効果音を生成するツールに貼る。`mp3` で書き出し、前後の無音は切る。上の3つ（★先）は、このゲームらしさが出る所なので、一番こだわる。M3で足した音は、次の表。

| ファイル | 場面 | プロンプト |
|---|---|---|
| ★先 `sfx/break.mp3` | 装備が壊れる | `Sharp metal and wood item shattering, short crunchy crack, 0.6 seconds, game sound effect.` |
| ★先 `sfx/craft.mp3` | 小釜で作成 | `Small pot bubbling then a bright pop and a short sparkle, 1 second, cozy game sound effect.` |
| ★先 `sfx/relic.mp3` | 大釜から煮物が出る | `Mystical rising shimmer ending in a warm bell chime, item reveal, 1.8 seconds.` |
| `sfx/reforge.mp3` | 合成 | `Two hammer strikes on an anvil followed by a rising metallic ring, 1 second.` |
| `sfx/repair.mp3` | 鍛錬 | `One light hammer tap with a small sparkle, 0.4 seconds.` |
| `sfx/slash.mp3` | 剣で攻撃 | `Quick sword slash with a solid hit, 0.3 seconds, game sound effect.` |
| `sfx/fire.mp3` | 炎の剣、炎の大剣 | `Fiery whoosh slash with a burst of flame, 0.5 seconds.` |
| `sfx/magic.mp3` | 杖の全体攻撃 | `Wide magical wave blast, sweeping sparkle, 0.6 seconds.` |
| `sfx/block.mp3` | 守り | `Wooden shield blocking a blow, dull solid thud, 0.3 seconds.` |
| `sfx/thorns.mp3` | トゲで返す | `Short sharp spikes stab, crisp prick, 0.25 seconds.` |
| `sfx/heal.mp3` | 回復 | `Gentle warm healing chime with soft bubbles, 0.7 seconds.` |
| `sfx/hurt.mp3` | 攻撃を受ける | `Blunt impact on a person, short muffled hit, no voice, 0.3 seconds.` |
| `sfx/bite.mp3` | かじる | `Creature biting down on metal, crunchy chomp, 0.4 seconds.` |
| `sfx/roar.mp3` | 威嚇、ドラゴンの怒り | `Short monster growl rising into a roar, 1 second.` |
| `sfx/tap.mp3` | ボタン | `Soft wooden click, very short, 0.1 seconds, user interface.` |
| `sfx/win.mp3` | 煮会の成功 | `Short cheerful victory jingle with marimba and flute, 2 seconds.` |
| `sfx/lose.mp3` | 力尽きる | `Short somber falling jingle with low strings, 2 seconds.` |

### M3で足した音

| ファイル | 場面 | プロンプト |
|---|---|---|
| `sfx/brew.mp3` | 大釜で煮込む | `Deep cauldron coming to a boil, low rumble and big bubbles, swelling for 0.8 seconds then quickly fading, no high sparkle, 1 second total.` |
| `sfx/punch.mp3` | 素手で攻撃 | `Bare fist punch, dull dry thud, no metal, 0.25 seconds, game sound effect.` |
| `sfx/down.mp3` | 敵を倒す | `Small monster popping and crumbling into bits, falling pitch, light, 0.4 seconds.` |
| `sfx/clear.mp3` | 最後以外の戦に勝つ | `Three short bright marimba notes, modest success cue, 0.8 seconds.` |
| `sfx/great.mp3` | 強化鍛錬 | `Two hammer strikes, the second stronger, ending in a bright ring, 0.6 seconds.` |
| `sfx/drink.mp3` | 煮汁を飲む | `Two quick gulps followed by one warm rising tone, no voice, 0.5 seconds.` |
| `sfx/stuff.mp3` | 壺に入れる | `Object dropping snugly into a clay jar, hollow clunk, 0.35 seconds.` |
| `sfx/weaken.mp3` | 気弱にする | `Soft deflating tone sliding down, gentle, 0.4 seconds.` |
| `sfx/charge.mp3` | 敵がためる | `Low trembling tone rising with tension, stops unresolved, 0.6 seconds.` |
| `sfx/revive.mp3` | 賢者の丸薬で起き上がる | `One low heartbeat then a warm tone opening upward, 1 second.` |
| `sfx/title.mp3` | 称号を得る | `Short proud five note fanfare on marimba and horn, 1.2 seconds.` |

- **演出に合わせる所：** `relic.mp3` は、始まりから0.85秒で鐘が鳴るように作る。煮物の絵がその瞬間に出る。`brew.mp3` は同時に鳴るので、高い音を入れない。`craft.mp3` は0.5秒で、できた装備が出る。`reforge.mp3` も同じ長さの演出に重なる
- `tap`、`punch`、`down`、`weaken` は何度も鳴る。短く、控えめにする
- かけら、火花、湯気はコードで描いているので、絵は要らない

## BGM

曲を生成するツールに貼る。歌なしで、繰り返せる物を選ぶ。

| ファイル | 場面 | プロンプト |
|---|---|---|
| `bgm/hunt.mp3` | タイトル、ふつうの戦、小釜 | `Instrumental, dark and low minimal ambient for a quiet night in the forest, sparse, one to three notes per bar over a soft low drone, long silences and decays, mellow sine-like synth and muted low strings, no drums, no arpeggios, calm and slightly warm, not scary, A minor, 60 BPM, seamless loop, no vocals.` |
| `bgm/boss.mp3` | ドラゴン戦 | `Instrumental, dark low minimal boss theme, slow and heavy, sparse deep heartbeat-like drum every two beats, low drone and muted low strings, tension from weight and not from speed or loudness, no fast rhythm, no brass fanfare, A minor, 72 BPM, seamless loop, no vocals.` |

- **暗い、低い、落ち着いている、音数が少ない** が方針（2027-01-02 に決定）。今の仮の2曲は明るく音数が多いので、作り直す
- 2曲は途中で切り替わるので、同じ調と音色にする。生成AIなら、hunt を参照音源にして boss を作る
- 低すぎる音は、スマホのスピーカーで聞こえない。200〜600Hzにも音があるかを、実機で確かめる
- 除外の欄があれば：`drums, hi-hat, arpeggio, bright melody, epic, orchestral hits, chiptune, vocals`（boss は `drums` を外す）

## 差し替え方

1. 背景の色を抜いて、PNG（透過）にする。縁に色が残らないか、画面の板の色（`#2b2f45`）の上で確かめる
2. 正方形にして、表の寸法へ縮める。余白は少なめ
3. [ASSETS.md](ASSETS.md) の「登録の手順」で、置いて登録する

効果音とBGMの入れ方は、[ASSETS.md](ASSETS.md) の「音を入れる時」。

## Claudeに頼む時の依頼文

コードで音や絵を作ってもらう時に、そのまま貼る。今ある音と絵は、この方法で作った。

### M3で足した効果音（受け取り済み）

添付：`.nogit-data/kama_assets_all/scripts/audio.py`

````text
ブラウザゲーム「素の釜」の効果音を、Pythonのコードで合成してください。
狩りで素材を集め、小さな釜で装備を作り、大釜で煮物を作る、少し暗くて温かい雰囲気のゲームです。

添付の audio.py は、今ある効果音18点とBGM2曲を作ったコードです。
tone、noise、mix、bubbles、arp などの関数をそのまま使い、同じチップチューン風の音色にそろえてください。
今ある音は変えず、下の11点だけを作ります。

## 共通の条件
- mp3、モノラル、44.1kHz、128kbps。ffmpegがなければwavで出す
- 最大音量は、今の効果音と同じ0.8
- 頭に無音を入れない。最初の0.01秒以内に鳴り始める
- 終わりは自然に消す。プツッという雑音を残さない
- 声、歌、既存の曲やゲームに似た旋律は使わない
- スマホの小さなスピーカーでも聞こえるよう、低音だけの音にしない
- 何度も鳴る音（★）は、短く控えめにし、耳に刺さる高音を避ける

## 作る音
| ファイル | 場面 | 長さ | 音の中身 |
|---|---|---|---|
| sfx/brew.mp3（作り直し） | 大釜で煮込む | 1.0秒 | 低いうなりと大きな泡。0.1秒で煮立ち、0.8秒へ向けて盛り上がり、すっと引く。高音は使わない |
| sfx/punch.mp3 ★ | 素手で攻撃 | 0.25秒 | 拳が当たる、鈍く乾いた音。剣のような金属音は入れない |
| sfx/down.mp3 ★ | 敵を倒す | 0.4秒 | ポンとはじけて、小さなかけらが散る。音程は下がる |
| sfx/clear.mp3 | 途中の戦に勝つ | 0.8秒 | 明るい3音。煮会の成功で鳴る win より、ずっと控えめに |
| sfx/great.mp3 | 強化した鍛錬 | 0.6秒 | 金づちを2回、2回目を強く。最後に明るい響き |
| sfx/drink.mp3 | 煮汁を飲む | 0.5秒 | ごくごくと2回飲み、温かい音が1つ上がる |
| sfx/stuff.mp3 | 壺に装備を入れる | 0.35秒 | 陶器の壺に、物がコトンと収まる |
| sfx/weaken.mp3 ★ | 相手の力を弱める | 0.4秒 | 力が抜けるように音程が下がる。不快な音にしない |
| sfx/charge.mp3 | 敵が力をためる | 0.6秒 | 低い音が震えながら上がり、解決せずに止まる |
| sfx/revive.mp3 | 倒れた主人公が起き上がる | 1.0秒 | 低い鼓動が1回、続けて温かい音が上へ広がる |
| sfx/title.mp3 | 称号を得る | 1.2秒 | 短く誇らしい5音ほど。win とは違う旋律 |

brew.mp3 は、今ある relic.mp3 と同時に鳴ります。
relic は上がっていく音で始まり、0.85秒で鐘が鳴ります。
重ねて再生し、濁らず、鐘が埋もれないことを確かめてください。

## 確かめること
作った後に全部の波形を測り、次を表にしてください。
実際の長さ、最大音量、平均音量、鳴り始めるまでの時間。
平均音量が今ある効果音の範囲から大きく外れた物は、直してください。

## 渡す物（1つのzip）
- assets/sfx/ に11点
- 作ったコード（audio_m3.py）。乱数の種を固定し、同じ音を作り直せるようにする
- 上の測定の表
````

### BGM 2曲

添付：`.nogit-data/kama_assets_all/scripts/audio.py`

````text
ブラウザゲーム「素の釜」のBGMを2曲、Pythonのコードで作ってください。
狩りで素材を集め、小さな釜で装備を作り、大釜で煮物を作るゲームです。画面は暗い紺色で、静かに考えて遊びます。

添付の audio.py は、今ある2曲（hunt と boss）と効果音を作ったコードです。
今の曲は、明るく音数が多いので作り直します。似せなくてかまいません。
書き出しの関数と、末尾の響きを頭へ回して継ぎ目をなくす作りは、そのまま使ってください。

## 目指す感じ
**暗い、低い、落ち着いている、音数が少ない。** 夜の森で、火の消えかけた釜のそばに1人で座っている感じ。
何十分も聞き続けるので、覚えやすい旋律より、気にならないことを優先します。

- 音と音の間に、しっかり無音か余韻を置く。迷ったら音を減らす
- 同時に鳴る音は3つまで。細かい刻み、アルペジオ、派手な打楽器は使わない
- 音域は低め。主な音は A1〜A3（55〜220Hz）、旋律も E4（330Hz）まで
- スマホの小さなスピーカーは低い音が出ない。低い音には弱い倍音を足し、200〜600Hzでも曲が分かるようにする
- 音色は、やわらかい三角波と正弦波が中心。矩形波は使わないか、ごく弱く。立ち上がりはゆっくり（0.03〜0.3秒）
- 怖がらせる曲ではない。不協和音を長く伸ばさず、悲しすぎず、静かで少し温かい
- 声、既存の曲やゲームに似た旋律は使わない

## 作る曲
| ファイル | 場面 | 速さと長さ | 中身 |
|---|---|---|---|
| bgm/hunt.mp3 | タイトル、ふつうの戦、小釜。一番長く流れる | 60BPM、4拍子、16小節（ちょうど64秒） | イ短調。低い持続音の上に、1小節に1〜3音だけの旋律。4小節に1回は旋律を休む。打楽器なし。たまに、遠くで釜が小さく泡立つ音 |
| bgm/boss.mp3 | 最後のドラゴン戦 | 72BPM、4拍子、16小節（約53.3秒） | 同じイ短調で、hunt の旋律を低く変形する。心臓の鼓動のような低い打音を2拍に1回。速さや音量ではなく、重さで緊張を出す。hunt より少しだけ音を増やしてよい |

2曲は途中で切り替わるので、調と音色をそろえてください。

## 効果音とぶつからないこと
- 曲の上に効果音が重なる。1〜3kHzは空けておく
- 平均音量（RMS）は 0.04〜0.06、最大は 0.4 以下。今の曲（平均0.07、最大0.6）より小さくする
- 急に大きくなる所を作らない。一番静かな4小節と、一番大きい4小節の差は6dB以内

## 継ぎ目
- くり返して流す。終わりの余韻は頭へ回し、つながった所で音も無音も途切れないようにする
- 長さは、拍数から計算した長さとぴったり同じにする
- 3回続けてつないだ物を作り、つなぎ目の前後0.1秒に、段差や無音がないことを波形で確かめる

## 形式
- mp3、モノラル、44.1kHz、96kbps。ffmpegがなければwavで出す

## 確かめること
次を測って、表にしてください。
長さ、最大音量、平均音量、1小節あたりの音の数、200Hzより下と、200〜600Hz、1〜3kHzの強さの割合、継ぎ目の段差。

## 渡す物（1つのzip）
- assets/bgm/ に2曲
- 作ったコード（bgm_m3.py）とMIDI。乱数の種を固定し、同じ曲を作り直せるようにする
- 上の測定の表
- できれば、hunt は雰囲気を少し変えた案をもう1つ（hunt_b.mp3）。どちらがよいか聞き比べる
````

### 足りない絵（7点。登録済み）

描き直す時や、後から絵を足す時の見本に残す。

変わり種の印5点と壺2点。アイコンは**16×16でそろえる**（作者の決定）。

添付：`.nogit-data/kama_icons_16px_named/` の `icons/` と `list.csv`、あれば大釜などを描いた `icons16_m3.py`

````text
ブラウザゲーム「素の釜」のドット絵アイコンを7点、PythonとPillowで描いてください。
狩りで素材を集め、小さな釜で装備を作り、大釜で煮物を作る、少し暗くて温かい雰囲気のゲームです。

添付の icons/ が今ある16×16の絵、icons16_m3.py が一番新しい3点を描いたコードです。
描き方をそろえてください。今ある絵は変えません。

## 共通の条件
- 背景は透過のPNG。正方形で、主役を枠いっぱいに描き、余白は少なめ
- 16×16。色は icons16_m3.py にある共通の18色だけ。中間色と半透明は使わない
- 輪郭は 0b1620 を1ドット。光は左上から
- 元の絵を描いてから、整数倍の最近傍で拡大する。ぼかさない
- 暗い面（#0b1620 と #2b2f45）の上で、輪郭がはっきり見えること
- 文字、光るふち、飾りの星、落ち影は入れない
- 1枚で伝えることは1つ。黒く塗りつぶしても、何の絵か分かる形にする

## 作る絵 1：変わり種の印（5点）
素材の絵の右下に、小さく重ねる印。約20pxまで縮むので、丸い地に、太い記号を1つだけ描く。
色だけに頼らず、記号の形で5つを見分けられるようにする。

| ファイル | キー | 元の寸法 → 書き出し | 地の色 | 記号 |
|---|---|---|---|---|
| mats/trait_sharp.png | trait_sharp | 16×16 → 256×256 | ff8a70 | 鋭い：斜めの刃先 |
| mats/trait_hard.png | trait_hard | 16×16 → 256×256 | 9ec9f5 | 硬い：六角形の石 |
| mats/trait_heal.png | trait_heal | 16×16 → 256×256 | 9aad4a | 癒しの：ハート |
| mats/trait_thorn.png | trait_thorn | 16×16 → 256×256 | 55b59a | トゲの：上向きのトゲ3本 |
| mats/trait_burst.png | trait_burst | 16×16 → 256×256 | f2c23a | 弾ける：四方へ飛び散る形 |

## 作る絵 2：壺（2点）
中に装備を入れて使う壺。今ある gear/tonic.png（癒しの壺）と gear/blood.png（血の壺）と並ぶので、輪郭の形で見分けられるようにする。

| ファイル | キー | 元の寸法 → 書き出し | 中身 |
|---|---|---|---|
| gear/keep_jar.png | gear_keepJar | 16×16 → 256×256 | 保存の壺。背の高い土の壺に、茶色の皮で蓋をして、縄で縛ってある |
| gear/odd_jar.png | gear_oddJar | 16×16 → 256×256 | 不思議な壺。紫の釉薬で、左右がゆがんだ形。胴に目のような模様が1つ |

## 確かめること
#0b1620 と #2b2f45 の上に並べた確認画像を作り、分かりにくければ直してください。
- 変わり種の印は 84px と 20px。今ある素材（牙、皮、核）の右下に重ねた所も見る
- 壺は 104px。今ある癒しの壺、血の壺と横に並べる

## 渡す物（1つのzip）
- assets/ と native/（拡大前）。どちらも上の表のフォルダ分けのまま
- 確認画像
- 描いたコード
````

## 使う前に

- **利用規約で、商用利用ができるか確かめる。** 無料の枠では商用利用できないサービスがある
- **生成した日、ツール名、使ったプロンプトを残す。** 公開先への生成AIの申告と、作り直しに使う
- 作家名や、他のゲームや作品の名前は、プロンプトに入れない
- できた物が、既にあるキャラクターに似ていないか目で見る
