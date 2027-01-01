# コードの構造

TypeScript と Phaser 4。画面の使い方は [README](../README.md)、進め方は [DEVELOPMENT.md](DEVELOPMENT.md)。

## 全体の流れ

```
押す → scenes（画面）→ session.act() → core の act(run, action)
                          │                     │ run を書き換え、起きたことを返す
                          ↓                     ↓
                    保存（platform）      GameEvent[] → EventPlayer（戦闘の演出）→ 画面を描き直す
```

- **`act(run, action)` が、煮会の中の操作の入口。** できない行動なら、何も変えずに `null` を返す
- 煮会をまたぐ記録（コース、図鑑）は `progress.ts` が扱う。大釜で煮込むと `settle()` が1つの煮会を終える
- 乱数の状態は `run.r` にある。**同じシードと同じ行動なら、必ず同じ結果になる**
- 画面は、差分を更新せず、状態から全体を描き直す（`BaseScene.redraw()`）

## フォルダ

| 場所 | 役割 |
|---|---|
| `src/core/` | ルール。Phaser、DOM、保存、`Math.random` を使わない（`tests/boundary.test.ts` が調べる） |
| `src/core/data/` | 数値と、装備、敵、煮物、初期煮物、行き先、デフォルト記録の一覧 |
| `src/game/` | Phaser の画面、部品、演出 |
| `src/platform/` | 保存。公開先で変わる物はここに置く |
| `src/i18n/` | 画面の文章（CSV） |
| `src/assets/` | 絵と音の登録（`manifest.ts`）、仮素材、クレジットに出す物（`credits.ts`） |
| `src/custom/` | ゲームの画面に重ねる、HTML で作る画面。数値を変える欄（`form.ts`）、カスタムゲーム（`panel.ts`）、絵の説明書（`manual.ts`） |
| `src/debug/` | デバッグ画面。欄は `src/custom/form.ts` を使い回す。開発中か `?debug=1` の時だけ読み込む |
| `tests/` | ルール、保存、文章、素材のテスト |
| `tools/` | 自動プレイ、通しプレイ、文章とフォントの生成、紹介用の画像。`tools/assets/` は素材を作ったコード |

## ルール（src/core）

| ファイル | 内容 |
|---|---|
| `types.ts` | `Run`（1煮会の全状態）、`Action`（できる操作）、`GameEvent`（起きたこと） |
| `run.ts` | `newRun()` で煮会を始め、`act()` で操作を受ける |
| `battle.ts` | 戦闘。`useGear()`、敵の予告 `intent()`、敵の強さ `scaleOf()` |
| `camp.ts` | 小釜。鍛錬、合成、作成、強化鍛錬、煮汁、壺、捨てる、並べ替え |
| `pick.ts` | 小釜に入れた素材と選んだ装備から、できることと送る行動を決める（`choicesOf()`）。逆に、装備からできることは `plansFor()`。小釜の画面は、ここの結果に文章と位置を付けるだけ |
| `cauldron.ts` | 大釜。素材の数から煮物を決める |
| `roll.ts`、`road.ts` | 無限煮会の行き先の抽選と、行き先、出来事を選ぶこと。選んでも何も増えないかは `isIdle()` |
| `style.ts` | 初期煮物、Lv、補正を足した装備の数値 `statsOf()`。最大体力 `maxHp()` と、最大耐久の上限 `maxDurability()` |
| `log.ts` | コースのログ。行動の前後と `GameEvent` から `logOf()` で作る。文章は持たない |
| `titles.ts` | 称号の条件 `titlesFor()` と効果 |
| `progress.ts` | コースの進行、引き継ぎ、煮物と初期煮物の付け外し、煮会3に勝った時の記録、記録から始める `startRecord()`、最高記録 |
| `data/presets.ts` | 無限煮会入口のデフォルト記録。自分の記録と同じ形 |
| `tips.ts` | 初めて遊ぶ人に出す1行の説明を、いつ出すか。見た物は `Progress.tips` に残る |
| `rng.ts` | シード付きの乱数 |

`run.phase` が、今いる場所を表す。

```
最初の3つの煮会：battle → camp → battle → … → battle（ドラゴン）→ pot
無限煮会　　　　：road → battle か event → camp → road → … → battle（ドラゴン）→ pot
負けた時　　　　：どこからでも pot（煮会3以降は、画面では大釜を通らず成績へ）
```

### 計算を二重に書かないための関数

画面と自動プレイも、自分で計算せずにこれを呼ぶ。

| 知りたいこと | 使う関数 |
|---|---|
| 装備の実際の効果 | `statsOf()` |
| 選んだ装備を使うと、自分の番に起きること | `planOf()`。写した `Run` で実際に使ってみる |
| 敵が予告どおりに動いた時に受ける合計（体力の帯の赤い所） | `incoming()`。写した `Run` で敵の番を進める。帯のどこからどこまでを赤くするかは `redPart()` |
| 使うと壊れる装備 | `willBreak()` |
| 煮汁の効果 | `brewPlus()` |
| 敵の次の行動と攻撃の数 | `intent()`。予告と実際の攻撃が、同じ値を使う |
| 煮物を重ねた時の効果の大きさ | `relicValue()`（`data/relics.ts`） |
| 鍛錬、合成、作成した後の装備 | `afterRepair()`、`afterMix()`、`afterReforge()`、`crafted()`。変わり種の補正は `traitPlus()` |
| 大釜に入れられる素材の数 | `potMats()` |
| 次の煮会へ持っていく物 | `startOf()`、`relicsFor()` |
| 付けられる煮物の数 | `relicSlots(stew)`（煮会の番号と同じ3〜9に、初期煮物の分の1つを足す）。使っている数は `usedSlots()`。無限煮会では、重ねた数だけ `course.equipped` に同じ物が並ぶ |
| 付けている初期煮物 | `activeStyle(course)`。`course.style` は選んだ物で、外しても残る |
| 大釜に入れなかった素材で増える最大体力 | `wasteBonus()` |
| 上限からあふれた耐久の回復 | `repairHeal()`、`reforgeHeal()`。小釜の画面は `Choice.heal` を使う |
| 賢者の丸薬の残りの回数 | `revivesLeft()` |
| 行き先から小釜へ戻れるか | `canGoBack()` |
| 無限煮会かどうか | `isExtra(stew)` |

## 画面（src/game）

| 場所 | 内容 |
|---|---|
| `session.ts` | 画面をまたぐ状態。行動のたびに保存する |
| `scenes/` | `Boot` `Language`（初めて開いた時の言語の選択）`Title` `Style` `Battle` `Camp` `Road`（行き先と出来事）`Pot` `Result` `Carry` `Final` `Relics` `Settings` `Titles`（称号）`Records`（無限煮会入口）`Credits`。`Boot` はBGMを読み終わるまで、`Title` の後ろに残る |
| `scenes/BaseScene.ts` | 画面の土台。描き直し、キー操作、上の帯 `topBar()`（場所、体力、煮物、素材）、右上の「？」と歯車 `corner()`、重ねて出す説明、ログ `openLog()`、2回押しのボタン |
| `scenes/flow.ts` | `run.phase` から、開く画面を決める |
| `ui/` | `Tile`（押せる四角）、`widgets`（札や棒）、`art`（絵か仮素材）、`rich`（数字の強調、用語の説明、♡）、`EnemyView`、`tip`（説明）、`words`（名前や並べた文。Phaser を使わない）、`logText`（ログを行とページにする） |
| `ui/lines.ts` | 印付きの文の折り返し。英単語の途中で切らず、日本語は「。」を行の頭に置かない。Phaser を使わない |
| `ui/backdrop.ts`、`ui/spots.ts` | 背景。画面ごとに `BaseScene` の `backdrop` で選ぶ。木や月などの部品は、**描いた文字や札と重なったら、別の場所に置くか、出さない**。画面を変えても、背景の側は直さなくてよい。部品の大きさは、読み込んだ絵から取る |
| `ui/spill.ts` | 文字のはみ出しと重なりを調べる。通しプレイが使う |
| `lang.ts` | 言語を替えて、タブの題と縦向きの案内もそろえる。選んだ言語を保存するのは `chooseLang()` |
| `audio.ts` | 効果音と曲。**鳴らす所はすべてここを通す。** 曲は1つだけで、画面が変わっても続く。画面ごとの曲は `BaseScene.music()` |
| `fx/Fx.ts` | 演出の部品：待つ、早送り、浮かぶ文字、釜へ飛び込む素材、光、揺れ、かけら、湯気。画面全体の揺れ `quake()` は設定で切れる |
| `fx/EventPlayer.ts` | 戦闘で起きたことを順に見せる。タップで早送り |
| `fx/sounds.ts` | `GameEvent` から鳴らす音を決める。Phaser を使わない |
| `theme.ts` | 色の役割 `C`（共通の18色だけ）、文字の段 `SIZE`、角を段に欠いた板 `box()`。Phaser は型だけを読むので、色と大きさはテストと `tools` からも使える |

- 文字は40px以上、押せる場所は高さ130px以上。スマホの横画面では約0.36倍に縮む。大きさは `SIZE` の段（40、48、60、76、96、160）から選び、数を直接書かない
- 受ける、減る、危険は赤（面は `danger`、文字は `hot`）。1つの色を別の意味に使わない
- 画面を作り直す時は、物を1つずつ `destroy()` する。`children.removeAll()` は並びから外すだけで、見えない物が押せるまま残る
- `canvas.dataset.screen`（例 `Battle:1-0-0`）は、通しプレイが画面の状態を待つための目印。`mark()` を変えたら `tools/e2e.ts` も直す
- 戦闘以外の演出は `BaseScene.animate()` で見せる。その間は画面全体を覆って操作を止め、押すかキーで早送りする。**保存と結果の計算は、演出の前に済ませる**
- 演出の途中で画面が変わったら、`Fx.wait()` は終わらない。続きが、消えた物に触らないようにするため
- `canvas.dataset.bgm` は今の曲、`dataset.sfx` は直近に鳴らした音30個。通しプレイが読む
- `canvas.dataset.tiles` には、今押せる `Tile` の名前と場所が入る。通しプレイは `g.press('act')` のように名前で押し、絵の説明書は矢印の先をここから取る
- `canvas.spills()` は、札や板や画面からはみ出した文字と、重なった文字を返す。通しプレイが撮る時だけ呼び、1つでもあれば失敗する
- 札、板、画面、隣の文字に収まらない文字は、描いた後に `ui/tuck.ts` が縮める（計算は `ui/fitting.ts`）。70％より小さくなるなら、通しプレイが失敗にする。その時は文を短くする
- 長くなりうる文字は、`label()` の `fit` で幅を決めると、超えた時だけ縮む。絵や背景の上の文字には、`edge` で暗い縁を付ける
- **押すと選ぶだけ、実行は必ずボタン。** 装備や素材の札を押しただけで、物を消費しない

## 保存（src/platform/save.ts）

| localStorage の名前 | 中身 |
|---|---|
| `plain-pot/progress` | 図鑑、回数、最高記録、称号、煮会3に勝った時の記録（新しい順に5件）、もう見た初回の説明、今のコース |
| `plain-pot/run` | 途中の煮会 |
| `plain-pot/log` | 直近のコースのログ。次のコースの初期煮物か記録を選ぶまで残す |
| `plain-pot/settings` | 効果音とBGMの音量（0〜5）、画面の揺れ、言語（まだ選んでいなければ `null`）。デバッグの「記録をすべて消す」では消えない |
| `plain-pot/custom-tune` | カスタムゲームの数値（変えた所だけ） |
| `plain-pot/debug-tune` | デバッグ画面で変えた数値（変えた所だけ） |

- `Run` の形を変えたら `RUN_VERSION` を上げる。古い途中経過は捨て、図鑑とコースは残す
- ログの形（`src/core/log.ts` の `LogEntry`）を変えたら `LOG_VERSION` を上げる。古いログだけを捨てる。行動や `GameEvent` を足したら、`logOf()` と、文章にする `src/game/ui/logText.ts` にも足す（抜けは `tests/combos.test.ts` が見つける）
- `Progress` の形を変えたら、古い記録も読めるように `readProgress()` で補い、`tests/save.test.ts` に例を足す
- カスタムゲームの数値は、コース（`Course.custom`）にも写す。これがあるコースは、図鑑、回数、最高記録、称号、記録に入れない（判断は `progress.ts` の `isRecorded()`）
- 保存できない環境では、閉じるまでの間だけ覚えておく

## 文章（src/i18n）

`texts/*.csv` → `tools/textsCsv.ts` → `texts.gen.ts`（自動で作るので直さない）→ `t('名前', { n: 3 })`。

- 日本語と英語はゲームの本体に入る。ほかの7言語は `texts/lang/*.csv` から `i18n/lang/*.gen.ts` になり、**選ばれた言語の分だけを、フォントと一緒に読む**（`loadTexts()`、`lang.ts` の `chooseLang()`）。訳がない文と、読めなかった時は英語になる
- 言語の一覧は `i18n/langs.ts`
- 言語は `setLang()` で替わる。画面を描いた後に替えたら、描き直す。画面の外で `t()` の結果を変数に残すと、前の言語のままになる
- デバッグ画面は日本語だけ。カスタムゲームは両方ある
- `t()` は普通の文字、`tr()` は数字と用語に印の付いた文を返す。`tr()` の文は `rich()` で描く
- `名前.about` の行がある用語は、`tr()` の文の中で色が付き、説明が出る
- 名前や `{n}` の書き忘れは、型検査で分かる
- フォントは、使う文字だけを抜き出して、言語ごとに分けて同梱している（`tools/chars.ts` の `FONT_SETS`）。新しい文字を使ったら `npm run texts`

CSVの書き方は [README](../README.md) の「文章を直す」。

## テストと道具

| 物 | 役割 |
|---|---|
| `npm test` | ルール、保存、文章、素材。数秒で終わる |
| `tests/run.test.ts` の固定の値 | 煮会300回の結果をまとめた値。**最初の3つの煮会のルールが、知らないうちに変わっていないか**を見張る。わざとルールを変えた時だけ更新する |
| `tests/helpers.ts` の `PLAIN` | テスト用の数値。調整でテストが壊れないよう、初期値とは別に決めてある |
| `tools/simulate.ts` | 自動プレイ。[TUNING.md](TUNING.md) |
| `tools/sounds.ts` | 音の長さ、大きさ、前後の無音を測る。`npm run sounds` |
| `tools/verify.ts`、`tools/sheet.ts` | 確認をまとめて行う。撮った画像を並べる |
| `tools/translate.ts` | 7言語の訳を足す、直す。[DEVELOPMENT.md](DEVELOPMENT.md) の「ほかの言語」 |
| `tools/guide.ts` | 絵の説明書。文は `guide.csv`、指す物と説明の置き場所は `SHEETS`。説明どうしか、指す物と重なったら失敗する |
| `tools/promo.ts`、`tools/gif.ts` | itch.io に載せる画像。表紙の絵は `tools/cover.ts` がコードで描き（`node tools/promo.ts cover` で表紙だけ作り直せる）、画面の画像とGIFはゲームを動かして撮る |
| `tools/e2e.ts` | 実ブラウザの通しプレイと撮影。名前に `_en` や `_de` が付く検査は、その言語で遊ぶ。`langs` と書くと、足した7言語の検査を全部走らせる（大きな更新の前だけ）。`npm run e2e -- [保存先] [検査の名前…]` で一部だけ走らせられる。`E2E_SHARD=1/4` で、4つに分けた1つ目だけを走らせる |
| `tools/play.ts`、`tools/scenes.ts` | ブラウザを開く、保存を入れる、押せるまで待つ。`scenes.ts` は、紹介用の画像と絵の説明書で使う途中の場面 |
| `.github/workflows/` | GitHub での確認（`ci.yml`）と、タグを付けた時の公開前の確認（`release.yml`）。[RELEASE.md](RELEASE.md) |

## 足す時に触る場所

名前を型に足すと、`manifest.ts` の仮素材や文章の抜けは、型検査が教えてくれる。下は、型では気づきにくい所を含めた一覧。

| 足す物 | 触る場所 |
|---|---|
| 敵 | `data/enemies.ts`、出る場所（`data/levels.ts`、無限煮会は `data/road.ts`）、`terms.csv`、`manifest.ts` |
| 装備 | `data/gear.ts`（作り方か合成元、鍛錬の素材）、`data/tune.ts`（数値）、`terms.csv`、`manifest.ts` |
| 初期煮物 | `data/styles.ts`、`data/tune.ts`、`style.ts` か `battle.ts`、`widgets.ts` の `styleAbout()`、`debug/panel.ts`、CSV、`manifest.ts` |
| 称号 | `data/titles.ts`、`titles.ts`、`data/tune.ts`、`widgets.ts` の `titleAbout()`、CSV |
| 変わり種の性質 | `types.ts` の `TRAIT_IDS`、`data/extra.ts` の `TRAIT_PLUS`、落とす敵（`data/enemies.ts`）、`tune.ts`、`terms.csv`、`manifest.ts` |
| 調整できる数値 | `data/tune.ts` と、欄の名前（`ui.csv` の `tune.…`。なければ型検査で分かる） |
| 煮物の効果 | `data/relics.ts` の `relicValue()`、使う場所（`battle`、`camp`、`run`、`style`）、`rules.csv`、`PLAYTEST.md` の表 |
| 出来事 | `data/road.ts`、`road.ts`、`scenes/Road.ts`、CSV、`manifest.ts`、`simulate.ts` の `eventMove()` |
| 敵の行動の種類 | `data/enemies.ts`、`battle.ts`、`types.ts` の `GameEvent`、`EventPlayer.ts`、`sounds.ts`、`EnemyView.ts` |
| 画面 | `scenes/`、`game/index.ts` の一覧、途中で開き直せるなら `flow.ts` |

足した後は、`docs/ASSET_PROMPTS.md` の一覧と `docs/TERMS.md` も合わせる。

## 将来の広げ方

| 案 | 変える所 |
|---|---|
| 分岐マップ | 無限煮会の行き先（`roll.ts`、`road.ts`、`Road.ts`）を広げる |
| 複数の狩人 | `run.heroes` は配列にしてある。今は先頭の1人だけを使う |
| PC版 | `platform/` に保存の実装を足す |
| 10番目の言語 | `i18n/langs.ts` の `EXTRA_LANGS` と `LANG_NAMES` に足し、`tools/translate.ts` で訳を入れる。新しい字を使うなら `chars.ts` と `fonts.ts`、`lang.ts` にも。言語を選ぶ画面は9つで埋まっているので、並べ方も変える |
