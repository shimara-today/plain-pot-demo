# 素材の生成プロンプト

画像、効果音、BGMを生成AIで作るためのプロンプト。英語の部分を生成ツールに貼る。

- **画像は、今すぐ差し替えられる**（背景と紹介用の絵を除く）。手順は「差し替え方」
- **背景、効果音、BGMは、まだ鳴らしたり表示したりする仕組みがない。** 背景はM4、音はM3で作る。素材だけ先に用意できる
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
| `icons/pot.png` | `icon_pot` | `One large round iron cauldron seen from the front, pale grey green, flat and very simple shape.` |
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

共通指定は使わず、次の文をそのまま使う。文字と札が上に載るので、暗く、模様を少なくする。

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

## 効果音（M3で鳴らす仕組みを作る）

効果音を生成するツールに貼る。`mp3` で書き出し、前後の無音は切る。上の3つ（★先）は、このゲームらしさが出る所なので、一番こだわる。

| ファイル | 場面 | プロンプト |
|---|---|---|
| ★先 `sfx/break.mp3` | 装備が壊れる | `Sharp metal and wood item shattering, short crunchy crack, 0.6 seconds, game sound effect.` |
| ★先 `sfx/craft.mp3` | 小釜で作成 | `Small pot bubbling then a bright pop and a short sparkle, 1 second, cozy game sound effect.` |
| ★先 `sfx/relic.mp3` | 大釜から煮物が出る | `Mystical rising shimmer ending in a warm bell chime, item reveal, 1.8 seconds.` |
| `sfx/brew.mp3` | 大釜で煮込む | `Large cauldron deep bubbling with low rumble, building up, 2 seconds.` |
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

## BGM（M3で鳴らす仕組みを作る）

曲を生成するツールに貼る。歌なしで、繰り返せる物を選ぶ。

| ファイル | 場面 | プロンプト |
|---|---|---|
| `bgm/hunt.mp3` | 通常の戦と小釜 | `Instrumental, calm but curious fantasy forest theme, plucked strings, marimba, soft hand percussion, a hint of bubbling, 90 BPM, seamless loop, no vocals.` |
| `bgm/boss.mp3` | ドラゴン戦 | `Instrumental, tense fantasy boss theme, driving drums, low strings and brass, urgent but not overwhelming, 130 BPM, seamless loop, no vocals.` |

## 差し替え方

1. 背景の色を抜いて、PNG（透過）にする。縁に色が残らないか、画面の板の色（`#2b2f45`）の上で確かめる
2. 正方形にして、表の寸法へ縮める。余白は少なめ
3. [ASSETS.md](ASSETS.md) の「登録の手順」で、置いて登録する

効果音とBGMは、`public/assets/sfx/` と `public/assets/bgm/` に置く。鳴らす仕組みは M3 で作る。

## 使う前に

- **利用規約で、商用利用ができるか確かめる。** 無料の枠では商用利用できないサービスがある
- **生成した日、ツール名、使ったプロンプトを残す。** 公開先への生成AIの申告と、作り直しに使う
- 作家名や、他のゲームや作品の名前は、プロンプトに入れない
- できた物が、既にあるキャラクターに似ていないか目で見る
