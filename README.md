# 素の釜（plain-pot-demo）

敵を狩り、素材を「小釜で使う」か「大釜に残す」かで悩む、ブラウザ用の小さなローグライト。流儀を選び、7戦の「煮」を3回行うと、1コースが終わる。

## 動かす

Node.js 22.12以上が必要。

```sh
npm install
npm run dev        # 開発用。表示されたURLを開く
npm run check      # 型検査、テスト、ビルド
npm run simulate   # 自動プレイで勝率を測る（打ち方ごと、流儀ごと）
npm run texts      # 画面の文章の一覧（docs/TEXTS.md）を作り直す
npm run fonts      # 文章の文字が変わったら、フォントを作り直す
npm run build && npm run e2e   # 実ブラウザで最初から最後まで遊ぶ検査
```

`npm run e2e` を初めて使うときは、ブラウザ本体（`npx playwright install chromium-headless-shell`）と、その動作に必要なライブラリ（`sudo npx playwright install-deps chromium-headless-shell`）を入れる。

## 操作

- マウス、タッチ：押すだけ。演出中に押すと早送り
- 守り、ひるみ、トゲ、流儀の印と、敵の予告：マウスを乗せるか、タッチすると説明が出る
- キーボード：`1`〜`6` で装備、`0` で素手、左右で敵を選ぶ。ほかの画面は矢印と `Enter`、`Esc` で戻る

## 文章を直す

画面の文章は `src/i18n/ja/` にある。用語（`terms.ts`）、効果と遊び方（`rules.ts`）、ボタンや見出し（`ui.ts`）、物語文（`story.ts`）に分かれている。

- 文章の中の `[block]` は用語、`{n}` は数が入る場所。用語は `terms.ts` を直すと、全部に効く
- 監修が済んだ文は、3つ目の値を `true` にする
- 直した後は `npm run texts` と `npm run fonts`。`npm test` が、言葉のぶれと一覧の古さを調べる

## 文書

- [docs/TERMS.md](docs/TERMS.md)：用語表
- [docs/TEXTS.md](docs/TEXTS.md)：画面の文章の一覧（監修用）
- [docs/BALANCE.md](docs/BALANCE.md)：自動プレイの勝率の記録
- [docs/PLAYTEST.md](docs/PLAYTEST.md)：デバッグ画面の使い方と、確かめる点
- [docs/ASSETS.md](docs/ASSETS.md)：必要な絵の一覧
- [docs/IDEAS.md](docs/IDEAS.md)：後で考える案

同梱フォントは Dela Gothic One と Zen Kaku Gothic New（どちらも SIL Open Font License 1.1）。
