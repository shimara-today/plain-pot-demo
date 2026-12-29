# 素の釜（plain-pot-demo）

敵を狩り、素材を「小釜で使う」か「大釜に残す」かで悩む、ブラウザ用の小さなローグライト。

## 動かす

Node.js 22.12以上が必要。

```sh
npm install
npm run dev        # 開発用。表示されたURLを開く
npm run check      # 型検査、テスト、ビルド
npm run simulate   # 自動プレイで勝率を測る（狩り1回と、3回の通し）
npm run build && npm run e2e   # 実ブラウザで最初から最後まで遊ぶ検査
```

`npm run e2e` を初めて使うときは、ブラウザ本体（`npx playwright install chromium-headless-shell`）と、その動作に必要なライブラリ（`sudo npx playwright install-deps chromium-headless-shell`）を入れる。

## 操作

- マウス、タッチ：押すだけ。演出中に押すと早送り
- 守りと攻撃低下の印：マウスを乗せるか、タッチすると説明が出る
- キーボード：`1`〜`6` で装備、`0` で素手、左右で敵を選ぶ。ほかの画面は矢印と `Enter`、`Esc` で戻る

## 文書

- [docs/BALANCE.md](docs/BALANCE.md)：自動プレイの勝率の記録
- [docs/PLAYTEST.md](docs/PLAYTEST.md)：デバッグ画面の使い方と、確かめる点
- [docs/ASSETS.md](docs/ASSETS.md)：必要な絵の一覧
- [docs/IDEAS.md](docs/IDEAS.md)：後で考える案

同梱フォントは Dela Gothic One と Zen Kaku Gothic New（どちらも SIL Open Font License 1.1）。
