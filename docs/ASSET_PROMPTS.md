# 素材を作る資料

今ある素材をもう一度作る時や、足す時の資料。素材は、Claudeに依頼文を渡し、Pythonのコードで作った。

- **同じ物を作り直す：** [tools/assets/](../tools/assets/) のコードを動かす（下の「作ったコード」）
- **描き直す、足す：** 種類ごとの依頼文を貼る。一覧もあわせて渡す
- 置き方と登録は [ASSETS.md](ASSETS.md)。使っている素材の正は `src/assets/manifest.ts`

## 共通の条件

- 暗めで温かい、狩りと釜のゲーム。画面の地は暗い紺（`#0b1620`）、板は `#2b2f45`
- 色は、共通の18色：`0b1620` `2b2f45` `4d5266` `8b929c` `c9d0c4` `f8f1dc` `7a3440` `d8504a` `ff8a70` `8f6244` `dba062` `f2c23a` `2f6f70` `55b59a` `5b4a99` `9ec9f5` `a88ae0` `9aad4a`
- ファイル名は英小文字、数字、`_` だけ
- 作家名や、他のゲームや作品の名前は、依頼文に入れない

## アイコン（58点）

置き場所は `public/assets/icons/`。16×16で描き、整数倍の最近傍で拡大する。

### 依頼文

````text
ブラウザゲーム「素の釜」のドット絵アイコンを、PythonとPillowで描いてください。
狩りで素材を集め、小さな釜で装備を作り、大釜で煮物を作る、少し暗くて温かい雰囲気のゲームです。

## 共通の条件
- 16×16。色は、下の18色だけ。中間色と半透明は使わない
  0b1620 2b2f45 4d5266 8b929c c9d0c4 f8f1dc 7a3440 d8504a ff8a70 8f6244 dba062 f2c23a 2f6f70 55b59a 5b4a99 9ec9f5 a88ae0 9aad4a
- 背景は透過のPNG。正方形で、主役を枠いっぱいに描き、余白は少なめ
- 輪郭は 0b1620 を1ドット。光は左上から
- 整数倍の最近傍で拡大する。ぼかさない
- 暗い面（#0b1620 と #2b2f45）の上で、輪郭がはっきり見えること
- 文字（煮物の数字を除く）、光るふち、飾りの星、落ち影は入れない
- 1枚で伝えることは1つ。黒く塗りつぶしても、何の絵か分かる形にする
- 添付した絵があれば、描き方をそろえる

## 作る絵
（下の一覧から、作る行を貼る）

## 確かめること
#0b1620 と #2b2f45 の上に、画面で使う大きさ（素材は36px、印は20px）で並べた確認画像を作り、分かりにくければ直してください。

## 渡す物（1つのzip）
assets/icons/（拡大後）、native/icons/（16×16）、確認画像、描いたコード
````

### 一覧

大きさは書き出しの1辺。指定がなければ256。

| ファイル（`icons/`） | キー | 描く物 |
|---|---|---|
| `hero.png`（512） | `hero` | 白いずきんと服の狩人 |
| `enemy_slime.png`（512） | `enemy_slime` | 緑の半球 |
| `enemy_wolf.png`（512） | `enemy_wolf` | 青の逆三角（オオカミの色の記号） |
| `enemy_boar.png`（512） | `enemy_boar` | 茶色の丸い体 |
| `enemy_turtle.png`（512） | `enemy_turtle` | 緑の甲羅と茶の腹 |
| `enemy_fire_lizard.png`（512） | `enemy_lizard` | 赤橙の稲妻の形の炎 |
| `enemy_dragon.png`（512） | `enemy_dragon` | 角のある赤い顔、黄色の目 |
| `mat_fang.png` | `mat_fang` | 白い牙1本 |
| `mat_hide.png` | `mat_hide` | 張った茶色の皮 |
| `mat_core.png` | `mat_core` | 赤い玉 |
| `event_peddler.png` | `event_peddler` | 行商の大きな背負い袋 |
| `event_spring.png` | `event_spring` | 水色のしずく |
| `event_forge.png` | `event_forge` | 灰色の金床 |
| `event_odd_pot.png` | `event_oddPot` | 紫の「？」 |
| `gear_sword.png` | `gear_sword` | 斜めの剣、黄色の鍔 |
| `gear_shield.png` | `gear_shield` | 水色と紫の盾、白い十字 |
| `gear_wand.png` | `gear_wand` | 紫の玉の杖 |
| `gear_fist.png` | `gear_fist` | 白い拳 |
| `gear_spike_shield.png` | `gear_spike` | 白いトゲの付いた緑の盾 |
| `gear_flame_sword.png` | `gear_flame` | 炎をまとった剣 |
| `gear_healing_jar.png` | `gear_tonic` | 赤い薬の入った瓶 |
| `gear_leather_sword.png` | `gear_leather` | 剣の右下に皮の印 |
| `gear_flint_sword.png` | `gear_flint` | 剣の右下に核の印 |
| `gear_tusk_shield.png` | `gear_tusk` | 盾の右下に牙の印 |
| `gear_cinder_shield.png` | `gear_cinder` | 盾の右下に核の印 |
| `gear_bone_wand.png` | `gear_bone` | 杖の右下に牙の印 |
| `gear_prayer_wand.png` | `gear_pray` | 杖の右下に皮の印 |
| `gear_spike_shield_upgraded.png` | `gear_needle` | トゲの盾の右下に緑の上矢印 |
| `gear_flame_sword_upgraded.png` | `gear_blaze` | 炎の剣の右下に緑の上矢印 |
| `gear_healing_jar_upgraded.png` | `gear_blood` | 赤い瓶の右下に緑の上矢印 |
| `gear_keep_jar.png` | `gear_keepJar` | 背の高い土の壺。茶色の皮のふたを縄で縛る |
| `gear_odd_jar.png` | `gear_oddJar` | 左右がゆがんだ紫の壺。胴に目の模様 |
| `relic_fang1_attack_up.png` | `relic_fang1` | 灰の地に、剣と上矢印。左下の黄の点が★の数（煮物は全部） |
| `relic_fang2_heal_on_kill.png` | `relic_fang2` | 灰の地に、どくろとハート（倒すと回復） |
| `relic_fang3_first_attack_x2.png` | `relic_fang3` | 灰の地に、剣と「×2」（初撃が2倍） |
| `relic_hide1_max_hp_up.png` | `relic_hide1` | 茶の地に、ハートと上矢印 |
| `relic_hide2_start_materials.png` | `relic_hide2` | 茶の地に、牙、皮、核と「＋」 |
| `relic_hide3_damage_down.png` | `relic_hide3` | 茶の地に、盾と下矢印 |
| `relic_core1_start_cores.png` | `relic_core1` | 赤の地に、核2つと「＋」 |
| `relic_core2_craft_durability_5.png` | `relic_core2` | 赤の地に、金づちと上矢印 |
| `relic_core3_repair_cost_1.png` | `relic_core3` | 赤の地に、金づちと「1」（鍛錬が素材1つ） |
| `relic_mix1_start_durability_up.png` | `relic_mix1` | 紫の地に、耐久の棒3本と上矢印 |
| `relic_mix2_win_material_up.png` | `relic_mix2` | 紫の地に、旗と核（勝つと素材が増える） |
| `relic_mix3_revive_once.png` | `relic_mix3` | 紫の地に、翼のハートと「1」（1回起き上がる） |
| `style_guard.png` | `style_guard` | 丸い紋章に盾 |
| `style_blood.png` | `style_blood` | 赤の紋章に血のしずく |
| `style_staff.png` | `style_staff` | 紫の紋章に星の杖 |
| `style_smith.png` | `style_smith` | 灰の紋章に金づち |
| `style_fist.png` | `style_fist` | 茶の紋章に拳 |
| `style_last.png` | `style_last` | 紺の紋章に砕ける刃 |
| `trait_sharp.png` | `trait_sharp` | 赤橙の丸い地に、斜めの刃先 |
| `trait_hard.png` | `trait_hard` | 水色の丸い地に、六角形の石 |
| `trait_heal.png` | `trait_heal` | 黄緑の丸い地に、ハート |
| `trait_thorn.png` | `trait_thorn` | 青緑の丸い地に、上向きのトゲ3本 |
| `trait_burst.png` | `trait_burst` | 黄の丸い地に、四方へ飛び散る形 |
| `pot.png`（576） | `icon_pot` | 正面から見た大釜。厚い縁、両わきの持ち手、短い脚 |
| `gear.png`（264） | `icon_gear` | 歯車（設定のボタン） |
| `brew.png`（264） | `icon_brew` | 紫の煮汁が入った木の杯と湯気 |

敵は、動物の絵ではなく、形と色の記号。煮物は、名前の食べ物ではなく、効果を表す記号。

## 効果音（28点）

置き場所は `public/assets/sfx/`。

### 依頼文

````text
ブラウザゲーム「素の釜」の効果音を、Pythonのコードで合成してください。
狩りで素材を集め、小さな釜で装備を作り、大釜で煮物を作る、少し暗くて温かい雰囲気のゲームです。
チップチューン風の音色でそろえます。

## 共通の条件
- mp3、モノラル、44.1kHz、128kbps。ffmpegがなければwavで出す
- 最大音量は0.8
- 頭に無音を入れない。最初の0.01秒以内に鳴り始める
- 終わりは自然に消す。プツッという雑音を残さない
- 声、歌、既存の曲やゲームに似た旋律は使わない
- スマホの小さなスピーカーでも聞こえるよう、低音だけの音にしない
- tap、punch、down、weaken は何度も鳴る。短く控えめにし、耳が痛くなる高音を避ける

## 作る音
（下の一覧から、作る行を貼る）

## 重なる音
- relic は、0.85秒で鐘が鳴る。煮物の絵がその瞬間に出る
- brew は relic と同時に鳴る。高い音を入れず、重ねても鐘が埋もれないようにする
- craft は0.5秒で、できた装備が出る。reforge も同じ長さの演出に重なる

## 確かめること
全部の波形を測り、長さ、最大音量、平均音量、鳴り始めるまでの時間を表にしてください。

## 渡す物（1つのzip）
assets/sfx/、作ったコード（乱数の種を固定し、同じ音を作り直せるようにする）、測定の表
````

### 一覧

「内容」の英語は、効果音を生成するAIにもそのまま貼れる。

| ファイル（`sfx/`） | 場面 | 内容 | コード |
|---|---|---|---|
| `tap.mp3` | ボタン | `Soft wooden click, very short, 0.1 seconds.` | `audio.py` |
| `slash.mp3` | 剣で攻撃 | `Quick sword slash with a solid hit, 0.3 seconds.` | `audio.py` |
| `fire.mp3` | 炎の剣で攻撃 | `Fiery whoosh slash with a burst of flame, 0.5 seconds.` | `audio.py` |
| `magic.mp3` | 杖の全体攻撃 | `Wide magical wave blast, sweeping sparkle, 0.6 seconds.` | `audio.py` |
| `punch.mp3` | 素手で攻撃 | `Bare fist punch, dull dry thud, no metal, 0.25 seconds.` | `audio_m3.py` |
| `down.mp3` | 敵を倒す | `Small monster popping and crumbling into bits, falling pitch, 0.4 seconds.` | `audio_m3.py` |
| `block.mp3` | 守り | `Wooden shield blocking a blow, dull solid thud, 0.3 seconds.` | `audio.py` |
| `thorns.mp3` | トゲで返す | `Short sharp spikes stab, crisp prick, 0.25 seconds.` | `audio.py` |
| `heal.mp3` | 回復 | `Gentle warm healing chime with soft bubbles, 0.7 seconds.` | `audio.py` |
| `hurt.mp3` | 攻撃を受ける | `Blunt impact on a person, short muffled hit, no voice, 0.3 seconds.` | `audio.py` |
| `bite.mp3` | かじる | `Creature biting down on metal, crunchy chomp, 0.4 seconds.` | `audio.py` |
| `roar.mp3` | 威嚇、ドラゴンの怒り | `Short monster growl rising into a roar, 1 second.` | `audio.py` |
| `charge.mp3` | 敵がためる | `Low trembling tone rising with tension, stops unresolved, 0.6 seconds.` | `audio_m3.py` |
| `weaken.mp3` | 気弱にする | `Soft deflating tone sliding down, gentle, 0.4 seconds.` | `audio_m3.py` |
| `revive.mp3` | 起き上がる | `One low heartbeat then a warm tone opening upward, 1 second.` | `audio_m3.py` |
| `break.mp3` | 装備が壊れる | `Sharp metal and wood item shattering, short crunchy crack, 0.6 seconds.` | `audio.py` |
| `clear.mp3` | 途中の戦に勝つ | `Three short bright marimba notes, modest success cue, 0.8 seconds.` | `audio_m3.py` |
| `win.mp3` | 煮会の成功 | `Short cheerful victory jingle, 2 seconds.` | `audio.py` |
| `lose.mp3` | 力尽きる | `Short somber falling jingle, 2 seconds.` | `audio.py` |
| `repair.mp3` | 鍛錬 | `One light hammer tap with a small sparkle, 0.4 seconds.` | `audio.py` |
| `great.mp3` | 強化鍛錬 | `Two hammer strikes, the second stronger, ending in a bright ring, 0.6 seconds.` | `audio_m3.py` |
| `reforge.mp3` | 合成 | `Two hammer strikes on an anvil followed by a rising metallic ring, 1 second.` | `audio.py` |
| `craft.mp3` | 小釜で作成 | `Small pot bubbling then a bright pop and a short sparkle, 1 second.` | `audio.py` |
| `drink.mp3` | 煮汁を飲む | `Two quick gulps followed by one warm rising tone, no voice, 0.5 seconds.` | `audio_m3.py` |
| `stuff.mp3` | 壺に入れる | `Object dropping snugly into a clay jar, hollow clunk, 0.35 seconds.` | `audio_m3.py` |
| `brew.mp3` | 大釜で煮込む | `Deep cauldron coming to a boil, low rumble and big bubbles, swelling for 0.8 seconds then fading, no high sparkle, 1 second.` | `audio_m3.py` |
| `relic.mp3` | 煮物が出る | `Mystical rising shimmer ending in a warm bell chime, item reveal, 1.8 seconds.` | `audio.py` |
| `title.mp3` | 称号を得る | `Short proud five note fanfare, 1.2 seconds.` | `audio_m3.py` |

## BGM（2曲）

置き場所は `public/assets/bgm/`。方針は **暗い、落ち着いている、音数が少ない。低音は控えめ**。

### 依頼文

````text
ブラウザゲーム「素の釜」のBGMを2曲、Pythonのコードで作ってください。
狩りで素材を集め、小さな釜で装備を作り、大釜で煮物を作るゲームです。画面は暗い紺色で、静かに考えて遊びます。

## 目指す感じ
暗い、低め、落ち着いている、音数が少ない。夜の森で、火の消えかけた釜のそばに1人で座っている感じ。
何十分も聞き続けるので、覚えやすい旋律より、気にならないことを優先します。
- 音と音の間に、しっかり無音か余韻を置く。迷ったら音を減らす
- 同時に鳴る音は3つまで。細かい刻み、アルペジオ、派手な打楽器は使わない
- 主な音は A1〜A3（55〜220Hz）、旋律も E4（330Hz）まで
- 低音の圧を強くしない。長く聞くと耳が疲れる。90Hzより下は削り、300〜900Hzを少し持ち上げる。200Hzより下は、音の強さ全体の半分まで
- スマホの小さなスピーカーでも分かるよう、低い音には弱い倍音を足し、200〜600Hzにも音を置く
- 音色は、やわらかい三角波と正弦波が中心。立ち上がりはゆっくり（0.03〜0.3秒）
- 怖がらせる曲ではない。悲しすぎず、静かで少し温かい
- 声、既存の曲やゲームに似た旋律は使わない

## 作る曲
（下の一覧のとおり）
2曲は途中で切り替わるので、調と音色をそろえてください。

## 効果音とぶつからないこと
- 曲の上に効果音が重なる。1〜3kHzは空けておく
- 平均音量（RMS）は0.04〜0.06、最大は0.4以下
- 一番静かな4小節と、一番大きい4小節の差は6dB以内

## 継ぎ目
- くり返して流す。終わりの余韻は頭へ回し、つないだ所で音も無音も途切れないようにする
- 長さは、拍数から計算した長さとぴったり同じにする
- 3回続けてつないだ物を作り、つなぎ目の前後0.1秒に段差や無音がないことを波形で確かめる

## 渡す物（1つのzip）
assets/bgm/（mp3、モノラル、44.1kHz、96kbps）、作ったコードとMIDI、
長さ、音量、1小節あたりの音の数、帯域ごとの強さ、継ぎ目の段差の表
````

### 一覧

「内容」の英語は、曲を生成するAIにもそのまま貼れる。

| ファイル（`bgm/`） | 場面 | 速さと長さ | 内容 |
|---|---|---|---|
| `hunt.mp3` | タイトル、ふつうの戦、小釜 | 60BPM、16小節（64秒） | `Instrumental, dark and low minimal ambient for a quiet night in the forest, sparse, one to three notes per bar over a soft low drone, long silences, mellow sine-like synth and muted low strings, gentle bass that is not boomy, no drums, no arpeggios, A minor, 60 BPM, seamless loop.` |
| `boss.mp3` | ドラゴン戦 | 72BPM、16小節（約53.3秒） | `Instrumental, dark low minimal boss theme, slow and heavy, sparse deep heartbeat-like drum every two beats, low drone and muted low strings, tension from weight and not from speed, gentle bass that is not boomy, A minor, 72 BPM, seamless loop.` |

## 背景（9点）と紹介用の画像

背景は [tools/assets/bg.ts](../tools/assets/bg.ts) で描く。`node tools/assets/bg.ts` で `public/assets/bg/` に書き出す。1マスは画面の20px。

| 種類 | 点 | 決まり |
|---|---|---|
| 地（96×54） | `forest`（夜の空と地面）、`wall`（石の壁と床） | 文字が直接載る。共通の18色を暗い紺に混ぜて、暗さをそろえる。文字との明るさの差は4.5以上（テストが調べる） |
| 部品（透過） | `tree_near` `tree_far` `tree_small` `moon` `tent` `campfire` `cauldron` | 文字や札と重なる時は、ゲームが別の場所へ置くか、出さない。置く場所の候補は `src/game/ui/backdrop.ts` |

- 部品を足す時は、`bg.ts` の `BACKDROPS`、`manifest.ts` の `BG_KEYS`、`backdrop.ts` の3か所
- 紹介用の画像は、別に描かない。`npm run promo`（`tools/promo.ts`）が、今のアイコンと背景と画面から作る

## 別の画風の候補

今はドット絵を使う。描き直す時に、画像生成AIで絵本風にするなら、次の文を共通の指定にして、一覧の「描く物」を英語にして続ける。

```
Game icon for a cozy-dark fantasy hunting and cooking-pot game. Flat storybook illustration, chunky rounded shapes,
thick dark brown outline, thin cream outer edge like a sticker, simple two-tone cel shading, warm light from upper left.
One single subject, centered, filling about 85% of a square frame. Bold silhouette readable at 40 pixels.
Plain flat solid magenta (#ff00ff) background. No text, no frame, no watermark.
```

- 版画風（暗い童話）にするなら、画風の文を `Hand-carved woodcut illustration, bold black linework, limited muted palette.` に替える
- 桃色や紫を含む物は、背景を `#00ff00` にする。抜く時に色が欠けないようにするため

## 作ったコード

[tools/assets/](../tools/assets/) にある。作業用のフォルダで動かし、できた物を目と耳で確かめてから `public/assets/` へ写す。必要な物は、Python、numpy、Pillow、ffmpeg。

| コード | 作る物 | 書き出し先（動かしたフォルダの下） |
|---|---|---|
| `audio.py` | 効果音（一覧の「コード」の列） | `full/assets/sfx/` |
| `audio_m3.py` | 効果音（一覧の「コード」の列） | `assets/sfx/` |
| `bgm_m3.py` | BGM2曲とMIDI | `assets/bgm/`、`midi/` |
| `icons16_m3.py` | `pot`、`gear`、`brew` | `assets/icons/`、`native/icons/` |
| `icons16_traits.py` | 変わり種の印5点、壺2点 | `assets/`、`native/` |

- **そのほかのアイコン48点を描いたコードは、まだGitにない。** 公開後に、作者が入れる予定。それまでは画像だけ。直す時は、PNGを直接直すか、依頼文で描き直す
- `audio.py` を動かすと `brew.mp3` も出るが、使うのは `audio_m3.py` の方

## 使う前に

- 利用規約で、商用利用ができるか確かめる
- 生成した日、ツール名、使った依頼文を残す。公開先への生成AIの申告と、作り直しに使う
- できた物が、既にあるキャラクターに似ていないか目で見る
