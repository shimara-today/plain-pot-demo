# itch.io で公開する手順

初めて公開する人が、上から順に行えば終わるように書いてある。タグと GitHub Actions の話は [RELEASE.md](RELEASE.md)。

2027-01-02 に itch.io の公式の説明を読んで書いた。**実際の編集画面では、まだ試していない。** 公式の説明に書いていなかった所には「画面で確かめる」と付けた。違っていたら、この文書を直す。

## 1. 用意する物

| 物 | どこにあるか |
|---|---|
| ゲームの zip | Actions の **Release** のページの `dist`（[RELEASE.md](RELEASE.md)）。開かずにそのまま使う |
| 表紙 | [promo/cover_en.png](../promo/cover_en.png)（630×500） |
| 動く画像 | [promo/play_en.gif](../promo/play_en.gif) |
| 画面の画像 | [promo/](../promo/) の `1_battle_en` から `5_endless_en` |
| 絵の説明書 | [public/guide/](../public/guide/) の画像（英語7枚、日本語7枚） |

画面や文章を変えた後なら、先に `npm run promo` と `npm run guide` で作り直す。

## 2. アカウントを作る

1. [itch.io](https://itch.io/) で登録する。名前はページの住所（`名前.itch.io`）になる
2. 確認のメールを開く
3. 2段階認証を入れる（乗っ取られると、遊ぶ人に別の物を配られるため）

無料で配るだけなら、支払いの設定は要らない。

## 3. ページを作る

Dashboard の **Create new project** を開き、次のように入れる。

| 欄 | 入れる値 |
|---|---|
| Title | `Plain Pot Demo / 素釜` |
| Project URL | `plain-pot-demo` |
| Short description | `Hunt monsters. Use what you get now, or save it for the stew.` |
| Classification | Games |
| Kind of project | **HTML** |
| Release status | Released か In development（画面で確かめる。デモなので、どちらでもよい） |
| Pricing | 無料。寄付を受けるかは好み（ブラウザで遊ぶ物は、寄付だけを受け取れる） |
| Uploads | `dist` の zip。**This file will be played in the browser** を選ぶ |
| Genre | Strategy |
| Visibility & access | **Draft**（まだ公開しない） |

題を `素釜` だけにしない。短すぎる題や、よくある言葉だけの題は、検索に出るまで時間がかかることがある。

### ブラウザでの表示（Embed options）

| 欄 | 入れる値 | 理由 |
|---|---|---|
| 出し方 | **Embed in page** | ページの中でそのまま遊べる |
| 大きさ | 幅 1280、高さ 720 | ゲームは横16：縦9。違う比にすると、余白が出る |
| Fullscreen Button | オン | 文字を大きくして遊べる |
| Mobile Friendly | オン | スマホでは全画面で開く |
| 向き | 横（Landscape）。欄があるかは、画面で確かめる | 縦にすると「横にしてください」と出る |
| Click to Play | オン | 押してから読み込む。最初に押した時から音が鳴る |
| Scrollbars | オフ | 画面に収まるので要らない |

### 画像

| 欄 | 入れる物 |
|---|---|
| Cover image | `cover_en.png`。**ないと検索に出ない** |
| Screenshots | `play_en.gif`、`1_battle_en.png`、`2_camp_en.png`、`3_cauldron_en.png`、`4_dishes_en.png`、`5_endless_en.png` の順 |

画像の大きさの上限は、画面で確かめる。GIF は約0.3MB、ほかはそれより小さいか同じくらい。

### 詳しい情報（Metadata）

| 欄 | 入れる値 |
|---|---|
| Tags | `Roguelite`、`Turn-based`、`Crafting`、`Pixel Art`、`Singleplayer`、`Short`。**出てきた候補から選ぶ。** 似た意味のタグを並べない |
| Languages | 英語、日本語、中国語（簡体、繁体）、韓国語、スペイン語、ポルトガル語（ブラジル）、フランス語、ドイツ語。細かい区別があるかは、画面で確かめる |
| Inputs | Mouse、Keyboard、Touchscreen |
| Platforms | HTML5 だけ。スマホは、実機で確かめてから書く |
| Average session | 自分で1コース遊んだ時間に近い物 |

### AI Disclosure

生成AIを使ったと答え、**コード、絵、音、文章**の全部を選ぶ。選ぶ欄の分け方は、画面で確かめる。「AI Assisted」の一覧に出る。

絵と音は、AIが書いたコードで作った物で、画像や音の生成AIは使っていない。それでもAIで作った物なので、使ったと答える。

### 説明文（Description）

下の2つの枠の文を、英語、日本語の順に貼る。`##` の行は、記号を消して **Header 2** にする。「（画像）」の行には、絵の説明書の画像を入れる。

```text
Hunt monsters. Use what you get now, or save it for the stew.

Plain Pot Demo is a small turn-based roguelite. Your gear breaks as you use it, and every hunt gives you only a few materials. Spend them at the camp pot to repair, craft or reforge your gear, or save them for the cauldron, where they become a Dish that makes you stronger.

- Free, and plays in your browser
- 3 Stews of 7 battles make one run. Win the third to reach the Endless Stew
- Want to jump in? Endless Stew Gate on the title screen starts you with strong gear
- Your progress is saved in your browser. Clearing your browser data erases it

## How to play
（画像：1_flow_en から 7_road_en までの7枚）

## Controls
Mouse or touch: press to choose, then press the yellow button
Keyboard: 1-6 gear, 0 fists, Enter to act, arrow keys to move, Esc to go back
On a phone, hold it sideways

## Languages
English, Japanese, Simplified Chinese, Traditional Chinese, Korean, Spanish, Brazilian Portuguese, French, German
Everything except Japanese was translated by AI and has not been checked by native speakers. If something reads wrong, please tell me in the comments.

## Made with AI
The code, pictures, sounds and text were made with Claude, an AI. The pictures and sounds come from code that it wrote.
```

```text
敵を狩り、手に入れた素材を、今使うか、煮込むために残すか。

「素釜」は、ターン制の小さなローグライトです。装備は使うたびに減り、素材は少ししか手に入りません。小釜で装備を鍛錬、作成、合成するか、大釜に残して、力になる煮物を作るかを選びます。

- 無料。ブラウザで遊べます
- 7戦の「煮会」を3回で、1コース。煮会3に勝つと、無限煮会へ進めます
- すぐ強い手持ちで遊びたい時は、タイトルの「無限煮会入口」から
- 途中経過は、ブラウザに保存されます。ブラウザのデータを消すと、なくなります

## 遊び方
（画像：1_flow_ja から 7_road_ja までの7枚）

## 操作
マウス、タッチ：押して選び、黄色いボタンで実行
キーボード：1〜6で装備、0で素手、Enterで行動、矢印で移動、Escで戻る
スマホは横向きで遊んでください

## 言語
日本語、英語、中国語（簡体、繁体）、韓国語、スペイン語、ポルトガル語（ブラジル）、フランス語、ドイツ語
日本語のほかは、AIが訳しました。その言語を話す人の確認は受けていません。おかしい所があれば、コメントで教えてください。

## AIの利用
コード、絵、音、文章は、AIの Claude と作りました。絵と音は、Claude が書いたコードで作った物です。
```

### コメント

**Comments** をオンにする。訳の誤りと不具合を教えてもらう場所になる。

## 4. Draft のまま確かめる

保存し、**View page** で開く。自分だけに見える。

- [ ] ゲームが始まり、最初に言語を選べる
- [ ] 音が鳴る
- [ ] Fullscreen Button で大きくなり、戻れる
- [ ] 設定の「絵の説明書」が開き、下まで読めて、閉じられる
- [ ] 途中でページを読み直しても、「続きから」で戻れる
- [ ] スマホの横向きで、始まりから1戦まで遊べる（iPhone と Android）
- [ ] 表紙、画像、説明文が崩れていない

遊びの中で見る点は [PLAYTEST.md](PLAYTEST.md)。

## 5. 公開する

1. 編集画面の **Visibility & access** を **Public** にして保存する
2. **Disable new downloads & purchases** と **Unlisted in search & browse** は、オンにしない（検索に出なくなる）
3. ログインしていないブラウザで、ページを開いて遊べるか見る

検索に出るまで、時間がかかることがある。数日待つ。**ページを消して作り直さない。**

## 6. 公開した後

- **更新：** 新しい zip を上げ、古い zip を消して保存する。遊ぶ人にはすぐ届くので、先に Draft の別のページで確かめる
- **戻す：** 前の zip を上げ直す。そのため、**公開した zip は手元に残す**（GitHub からは14日で消える）
- **遊んだ人の記録：** 更新しても残る。Project URL を変えた時にどうなるかは確かめていないので、変えない
- **訳の指摘：** `src/i18n/texts/lang/` のCSVを直す（[DEVELOPMENT.md](DEVELOPMENT.md) の「ほかの言語」）

## うまくいかない時

| 起きたこと | 見る所 |
|---|---|
| ゲームの枠が真っ白、404 | zip の一番上に `index.html` があるか。フォルダごと zip にすると、1段深くなる |
| zip を受け付けない | 展開した後で1,000ファイルまで、合計500MBまで、1ファイル200MBまで、ファイルの場所は240字まで。今のゲームは約140ファイル、約7MB |
| 絵や音だけが出ない | ファイル名の大文字と小文字。itch.io は区別する |
| 「This file will be played in the browser」がない | Kind of project が HTML か |
| 検索に出ない | Public、表紙、ブラウザで遊べる物の3つがそろっているか。そろっていれば待つ |
