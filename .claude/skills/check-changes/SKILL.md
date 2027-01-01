---
name: check-changes
description: 素釜で改修をした後の確認手順。コード、数値、文章、素材を変えた後、コミットや報告の前に使う。
---

# 改修の後の確認

## 1. 変えた物に応じた準備

| 変えた物 | 先に行うこと |
|---|---|
| `src/i18n/texts/*.csv` | `npm run texts`。7言語の訳の抜けと古い訳の数が出る。普段はそのままでよく、大きな更新の前にだけそろえる（`docs/DEVELOPMENT.md` の「ほかの言語」） |
| `src/i18n/texts/lang/*.csv` | `npm run texts`。大きな更新の前は `npm run verify -- langs` も |
| 絵の説明書に出る画面、`guide.csv` | `npm run guide`。14枚を目で見る |
| 仮素材の文字（`src/assets/manifest.ts`） | `npm run fonts` |
| 音（`public/assets/sfx`、`bgm`） | `npm run sounds` で長さ、大きさ、無音を測る。耳で確かめていないことを報告に書く |
| 特殊な煮物 | `docs/PLAYTEST.md` の表を見直す |
| 煮物、装備、素材、行動、上限を足した | `docs/TESTING.md` の「要素を足した時」に沿って、組み合わせのテストにも足す |
| 決まりを変えた | 古い決まりを確かめている所を、`tests` と `tools/e2e.ts` の両方で探して直す |
| 不具合を直す | 先に失敗するテストを書き、落ちるのを見てから直す |

## 2. まとめて確認

```sh
npm run verify                      # 型検査、テスト、ビルド、通しプレイ全部、一覧画像
npm run verify -- pc_jars custom    # 通しプレイを一部だけ
```

- 通しプレイの名前は `tools/e2e.ts` の末尾の `all`
- 画面を変えたら、`dist-e2e/sheets/*.png` を Read で開いて目で見る。文字切れ、重なり、押せる物の区別
- 特定の画面だけ見直すなら `node tools/sheet.ts dist-e2e 名前の一部`
- ブラウザの起動に失敗してライブラリが足りないと出たら、README の「動かす」を見る

## 3. ルールか数値を変えた時

`npm run simulate` を回し、結果を `docs/BALANCE.md` の一番上に残す。手順は `docs/TUNING.md`。
最初の3つの煮会（`quick`）と無限煮会（`extra`）は、互いに依存しないので同時に回せる。
デフォルト記録（`src/core/data/presets.ts`）を変えた時は `presets`。

## 4. 報告に書くこと

失敗した物、飛ばした確認、目で見ていない画面。
