# 素釜 / Plain Pot Demo

敵を狩り、素材を「小釜で使う」か「大釜に残す」かで悩む、ブラウザ用の小さなローグライト。初期煮物を選び、7戦の「煮会」を3回行うと、1コース。煮会3に勝てば、敵がどんどん強くなる「無限煮会」へ進める。タイトルの「無限煮会入口」からは、用意してある強めの手持ちで、すぐ無限煮会を遊べる。9つの言語（日本語、英語、中国語の簡体と繁体、韓国語、スペイン語、ポルトガル語、フランス語、ドイツ語）で遊べる。

## 動かす

Node.js 22.18以上が必要。

```sh
npm install
npm run dev        # 開発用。表示されたURLを開く
npm run check      # 型検査、テスト、ビルド
npm run simulate   # 自動プレイで勝率を測る（打ち方ごと、初期煮物ごと）
npm run texts      # 文章のCSVを直した後に。調べて、フォントも作り直す
npm run fonts      # 仮素材の文字が変わったら、フォントを作り直す
npm run build && npm run e2e   # 実ブラウザで最初から最後まで遊ぶ検査
npm run verify     # check と e2e をまとめて行い、撮った画像を数枚に並べる
npm run verify -- langs   # 足した7言語で、細かい画面まで回る。訳した後と、公開の前に
npm run guide      # 絵の説明書を public/guide/ に作り直す
npm run promo      # itch.io に載せる表紙、画面の画像、GIFを promo/ に作り直す
```

`npm run e2e` を初めて使うときは、ブラウザ本体（`npx playwright install chromium-headless-shell`）と、その動作に必要なライブラリ（`sudo npx playwright install-deps chromium-headless-shell`）を入れる。

## 操作

- マウス、タッチ：押すだけ。演出中に押すと早送り
- 守り、気弱、トゲ、初期煮物の印と、敵の予告：マウスを乗せるか、タッチすると説明が出る
- 戦闘：装備を押して選び、「行動する」で使う。使うと敵も動く。同じ装備をもう一度押してもよい
- 色の付いた言葉も、乗せるか触ると説明が出る
- キーボード：`1`〜`6` で装備、`0` で素手、`Enter` で行動、左右で敵を選ぶ。ほかの画面は矢印と `Enter`、`Esc` で戻る

初めて開いた時は、言語を選ぶ。後からは、設定の「言語 / Language」で替える。

## カスタムゲーム

設定画面の右下の歯車を7回続けて押すと、数値を変える画面が開く。「この数値で始める」で、変えた数値の新しいコースになる（今のコースは捨てる）。図鑑、回数、最高記録には残らない。「値をコピー」と「欄の値を使う」で、数値を人に渡せる。

## 文章を直す

画面の文章は `src/i18n/texts/` のCSVにある。日本語と英語は下の4つで、ほかの7言語の訳は `lang/` にある（直し方は [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) の「ほかの言語」）。絵の説明書の文は `guide.csv`（直したら `npm run guide`）。CSVが監修の一覧も兼ねる。

| ファイル | 中身 |
|---|---|
| `terms.csv` | 用語とその説明。装備、敵、煮物の名前。言葉の決まりは [docs/TERMS.md](docs/TERMS.md) |
| `rules.csv` | 効果と遊び方の説明。数値の意味は正確に書く |
| `ui.csv` | ボタン、見出し、数の表示 |
| `story.csv` | 物語の文。調子はここで整える。「狩り」はこの中だけで使える |

列は「名前、使う場面、ja、ja監修、en、en監修」。

- 直すのは ja と en の列。名前は変えない（コードが使う）
- 監修が済んだら、監修の列に `済` と書く
- `[block]` は用語、`{n}` は数が入る場所。用語は `terms.csv` を直すと、全部が変わる
- セルの中の改行は、画面でも改行になる
- 表計算ソフトは LibreOffice か Google スプレッドシートが安全。文字コードは UTF-8、区切りはカンマ
- ja と en は、どちらも空にできない。`{n}` は両方に同じ物を書く
- 英語は、単数と複数で形が変わらない書き方にする（「5 turns」ではなく「Turns 5」）。長いと札からはみ出すので、`npm run verify` が画面で調べる

`npm run dev` の間は、保存するとすぐ画面に出る。直し終わったら `npm run texts`（フォントも作り直す）。`npm test` は、言葉のぶれとCSVの形を調べる。

## 文書

- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)：開発の経緯と進め方、わかっている不具合。**初めて読むならここから**
- [docs/TESTING.md](docs/TESTING.md)：テストの方針と足し方
- [docs/CODE.md](docs/CODE.md)：コードの構造と、何かを足す時に触る場所
- [docs/RELEASE.md](docs/RELEASE.md)：GitHub での自動の確認と、公開するビルドの作り方
- [docs/ITCH.md](docs/ITCH.md)：itch.io で公開する手順と、ページに貼る文章
- [docs/HANDOVER.md](docs/HANDOVER.md)：同じやり方で、別のゲームを作るための引き継ぎ
- [docs/TUNING.md](docs/TUNING.md)：数値の調整とレベルデザイン
- [docs/TERMS.md](docs/TERMS.md)：用語表
- [docs/BALANCE.md](docs/BALANCE.md)：自動プレイの勝率の記録
- [docs/PLAYTEST.md](docs/PLAYTEST.md)：デバッグ画面の使い方と、確かめる点
- [docs/ASSETS.md](docs/ASSETS.md)：素材の扱い方
- [docs/ASSET_PROMPTS.md](docs/ASSET_PROMPTS.md)：素材をもう一度作るための依頼文と一覧
- [docs/DESIGN_AUDIT.md](docs/DESIGN_AUDIT.md)：画面の指針と4原則で見直した結果、残っている違い
- [docs/IDEAS.md](docs/IDEAS.md)：後で考える案

作者は shimara-today。絵と音は、Claude（AI）が書いたコードで作った。同梱フォントは Dela Gothic One、Zen Kaku Gothic New、Noto Sans SC / TC / KR（どれも SIL Open Font License 1.1）、ゲームエンジンは Phaser（MIT License）。ゲームの設定の「クレジット」にも出る。
