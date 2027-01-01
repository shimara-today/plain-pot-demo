# 確認と公開の手順

GitHub Actions が変更を確かめ、**人が itch.io へ上げる。** 設定項目は下の「[itch.io の設定項目](#itchio-の設定項目)」、手元の確認は [check-changes](../.claude/skills/check-changes/SKILL.md)。

自動では送らない。送るには itch.io の鍵を GitHub に置く必要があり、漏れた時の害が、たまにしか上げない手間より大きいため。

2027-01-02 に GitHub で動くことを確かめたのは、push の時の分（型検査、テスト、ビルド）だけ。通しプレイとタグの分は、まだ GitHub では動かしていない。

## いつ、何が動くか

| きっかけ | 型検査、テスト、ビルド | 通しプレイ | 7言語の画面 | タグと版の照合 |
|---|---|---|---|---|
| `main` か `feat/…` へ push | ○ | — | — | — |
| プルリクエスト | ○ | ○ | — | — |
| Actions のタブから手動（CI） | ○ | ○ | — | — |
| `v0.1.0`、`v1.0.0` のような、大きな更新のタグ | ○ | ○ | ○（訳の抜けも） | ○ |
| `v0.1.1` のような、小さな直しのタグ | ○ | ○ | — | ○ |

- ビルドした物は、実行のページの下の Artifacts に `dist` として14日間残る。通しプレイは、この `dist` で遊ぶ
- 通しプレイは4台に分けて同時に走らせる。失敗した時だけ、撮った画像を7日間残す
- push のたびに通しプレイを回さないのは、非公開のリポジトリでは Actions の無料の時間に上限があるため。公開のリポジトリなら `ci.yml` の `e2e` の `if:` を外してよい
- 手動の実行は、`ci.yml` が `main` に入ってから使える

## 公開の手順

1. `package.json` の `version` を上げ、コミットする（初回は `0.1.0` のまま）
2. 同じ版のタグを付けて push する。版が違うと、最初の段階で止まる。**末尾が `.0` の版は大きな更新とみなし**、7言語の訳に抜けか古い訳があっても止まる

   ```sh
   git tag v0.1.0
   git push origin v0.1.0
   ```

3. Actions の **Release** が全部成功したら、そのページの Artifacts から `dist` をダウンロードする。**zip のまま使う**（一番上に `index.html` が入っている）
4. itch.io へ上げる。初回は、下の「itch.io の設定項目」でページを作る。2回目からは、新しい zip を上げて古い zip を消す

タグを付ける前に、手元で次を済ませておく。

```sh
npm run guide && npm run promo # 画面を変えていたら。画像を目で見て、コミットする
node tools/texts.ts --strict   # 大きな更新の時だけ。7言語の訳に、抜けと古い訳がない
npm run verify -- langs        # 大きな更新の時だけ。7言語の画面に、はみ出しがない
```

## itch.io の設定項目

2027-01-02 に保存した「Create a new project」の画面の、上から順。**太字**は、最初の値から変える所。画面が変わっていたら、この表を直す。

### 用意する物

| 物 | どこにあるか |
|---|---|
| ゲームの zip | Actions の **Release** のページの `dist`。開かずにそのまま使う |
| 表紙 | [promo/cover_en.png](../promo/cover_en.png)（630×500） |
| 動く画像 | [promo/play_en.gif](../promo/play_en.gif) |
| 画面の画像 | [promo/](../promo/) の `1_battle_en` から `5_endless_en` |
| 絵の説明書 | [public/guide/](../public/guide/) の画像（英語7枚、日本語7枚） |

画面や文章を変えた後なら、先に `npm run promo` と `npm run guide` で作り直す。

アカウントは、2段階認証を入れておく（乗っ取られると、遊ぶ人に別の物を配られるため）。上に出る「You don't have payment configured」は、無料で配るならそのままでよい。

### 基本

| 欄 | 選べる物 | 入れる値 |
|---|---|---|
| Title | | **`Plain Pot Demo / 素釜`**。`素釜` だけだと短すぎて、検索に出るのが遅れることがある |
| Project URL | | **`plain-pot-demo`**。後で変えない |
| Short description or tagline | 任意。題と同じ言葉を避ける | **`Hunt monsters. Use what you get now, or save it for the stew.`** |
| Classification | Games、Game assets、Game mods、Physical games、Albums & soundtracks、Tools、Comics、Books、Other | Games |
| Kind of project | Downloadable、HTML、Flash、Java applet、Unity ≤ 5.3 | **HTML** |
| Release status | Released、In development、On hold、Canceled、Prototype | In development（製品版を作るなら。デモで終わりなら Released） |
| Pricing | $0 or donate、Paid、No payments | **No payments**。寄付を受けるなら $0 or donate と、Suggested donation の額 |

### Uploads

**Upload files** で `dist` の zip を上げる。上げた後に出る **This file will be played in the browser** をオンにする。1ファイル1GBまでと出るが、公式の説明では、ブラウザで遊ぶ物は展開後で合計500MB、1ファイル200MB、1,000ファイルまで。今のゲームは約140ファイル、約7MB。

Dropbox、External file、butler は使わない。

### Embed options

| 欄 | 選べる物 | 入れる値 |
|---|---|---|
| How should your project be run in your page? | Embed in page、Click to launch in fullscreen | Embed in page |
| 大きさの決め方 | Manually set size、Auto-detect size（Unity だけ） | Manually set size |
| Viewport dimensions | 幅と高さ（px） | **1280 × 720**。違う比にすると、余白が出る |
| Mobile friendly | | **オン** |
| Orientation（Mobile friendly をオンにすると出る） | Default、Landscape、Portrait | **Landscape** |
| Automatically start on page load | | オフ。押してから読み込むので、最初から音が鳴る |
| Fullscreen button | | **オン** |
| Enable scrollbars | | オフ |
| SharedArrayBuffer support | 試験中の機能 | オフ。使っていない |

### Details

| 欄 | 選べる物 | 入れる値 |
|---|---|---|
| Description | 見出し、画像、折りたたみ（Collapsible section）、表など | 下の「ページに貼る文章」 |
| Genre | Action、Adventure、Card Game、Puzzle、Role Playing、Simulation、Strategy、Survival、Visual Novel など | **Strategy** |
| Tags | 10個まで。Genre と対応機種に出した物は入れない | **`roguelite` `turn-based` `crafting` `pixel-art` `singleplayer` `short` `2d` `monsters`**（どれも候補にある） |
| AI generation disclosure | Yes、No | **Yes** |
| What kind of AI generated content is used? | Graphics、Sounds、Text & Dialog、Code。Yes なら必須 | **4つとも** |
| Statement of AI usage | 任意。ページに出る | **`The code, pictures, sounds and text were made with Claude, an AI. The pictures and sounds come from code that it wrote.`** |
| App store links | Steam、App Store など | 空 |
| Custom noun | 空なら「game」 | 空 |
| Download & install instructions | ダウンロードした人に出る文 | 空。ブラウザで遊ぶため |

### Community と Visibility & access

| 欄 | 選べる物 | 入れる値 |
|---|---|---|
| Community | Disabled、Comments、Discussion board | Comments。訳の誤りと不具合を教えてもらう |
| Visibility & access | Draft、Restricted、Public | Draft。Public は、1回保存した後でないと選べない |

### 画像（右側）

| 欄 | 決まり | 入れる物 |
|---|---|---|
| Upload Cover Image | 必須。最小 315×250、おすすめ 630×500 | **`cover_en.png`**（630×500） |
| Gameplay video or trailer | YouTube か Vimeo | 空 |
| Screenshots | 3〜5枚がおすすめ | **`play_en.gif`、`1_battle_en.png`、`2_camp_en.png`、`4_dishes_en.png`、`5_endless_en.png`** の順 |

最後に **Save & view page**。

### 保存した後に出る欄

対応言語、操作方法、1回の長さは、作る時の画面にはない。保存した後の編集画面で探す（**まだ見ていない**）。

| 欄 | 入れる値 |
|---|---|
| 言語 | 英語、日本語、中国語（簡体、繁体）、韓国語、スペイン語、ポルトガル語（ブラジル）、フランス語、ドイツ語 |
| 操作方法 | マウス、キーボード、タッチ |
| 1回の長さ | 自分で1コース遊んだ時間に近い物 |

### ページに貼る文章

英語、日本語の順に貼る。`##` の行は、記号を消して **Header 2** にする。「（画像）」の行には、**Add image** で絵の説明書の画像を入れる。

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

## Draft のまま確かめる

保存し、**View page** で開く。自分だけに見える。

- [ ] ゲームが始まり、最初に言語を選べる
- [ ] 音が鳴る
- [ ] Fullscreen Button で大きくなり、戻れる
- [ ] 設定の「絵の説明書」が開き、下まで読めて、閉じられる
- [ ] 途中でページを読み直しても、「続きから」で戻れる
- [ ] スマホの横向きで、始まりから1戦まで遊べる（iPhone と Android）
- [ ] 表紙、画像、説明文が崩れていない

遊びの中で見る点は [PLAYTEST.md](PLAYTEST.md)。

## 公開する

1. 編集画面の **Visibility & access** を **Public** にして保存する
2. **Disable new downloads & purchases** と **Unlisted in search & browse** は、オンにしない（検索に出なくなる）
3. ログインしていないブラウザで、ページを開いて遊べるか見る

検索に出るまで、時間がかかることがある。数日待つ。**ページを消して作り直さない。**

## 公開した後

- **更新：** 新しい zip を上げ、古い zip を消して保存する。遊ぶ人にはすぐ届くので、先に Draft の別のページで確かめる
- **戻す：** 前の zip を上げ直す。そのため、**公開した zip は手元に残す**（GitHub からは14日で消える）
- **遊んだ人の記録：** 更新しても残る。Project URL を変えた時にどうなるかは確かめていないので、変えない
- **訳の指摘：** `src/i18n/texts/lang/` のCSVを直す（[DEVELOPMENT.md](DEVELOPMENT.md) の「ほかの言語」）

## 失敗した時

| 起きたこと | 見る所 |
|---|---|
| 訳の照合で止まった | 手元で `node tools/texts.ts --strict`。直し方は [DEVELOPMENT.md](DEVELOPMENT.md) の「ほかの言語」 |
| `check` が落ちた | 手元で `npm run check`。手元で通るなら、コミットし忘れたファイル |
| 通しプレイが落ちた | Artifacts の画像。手元では `npm run verify -- 検査の名前` |
| 通しプレイが「ならない」「押せる…がない」で、時々だけ落ちる | 機械が遅い。`tools/e2e.ts` の `SLOW`（CI では待つ時間が3倍）を上げる |
| タグの番号を間違えた | `git tag -d v0.1.0` と `git push origin :v0.1.0` で消して、付け直す |
| `dist` が消えていた | Actions のページで、その実行をもう一度走らせる。古くて走らせられなければ、タグの版を手元で `npm ci && npm run build` し、`dist` の**中身**を zip にする |
| ゲームの枠が真っ白、404 | zip の一番上に `index.html` があるか。フォルダごと zip にすると、1段深くなる |
| zip を受け付けない | 展開した後で1,000ファイルまで、合計500MBまで、1ファイル200MBまで、ファイルの場所は240字まで。今のゲームは約140ファイル、約7MB |
| 絵や音だけが出ない | ファイル名の大文字と小文字。itch.io は区別する |
| 「This file will be played in the browser」がない | Kind of project が HTML か |
| 検索に出ない | Public、表紙、ブラウザで遊べる物の3つがそろっているか。そろっていれば待つ |

## 使っている物の更新

Actions は、版の番号ではなくコミットの値で固定してある（後ろのコメントが版）。配布元が乗っ取られて中身が替わっても、影響を受けないようにするため。上げる時は、値とコメントを両方直し、`actionlint` で書式を見る。
