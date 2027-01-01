# 確認と公開の自動化

GitHub Actions で、変更を確かめ、タグを付けると itch.io へ送る。手元の確認は [check-changes](../.claude/skills/check-changes/SKILL.md)。

**まだ一度も GitHub の上では動かしていない**（2027-01-02）。手元で確かめたのは、ワークフローの書式（actionlint）と、新しく写したリポジトリを2コアに絞って動かした `npm ci`、`npm run check`、通しプレイの4組のうち2組。itch.io への送信は試していない。最初の push の後、Actions のタブで結果を見る。

## いつ、何が動くか

| きっかけ | 型検査、テスト、ビルド | 通しプレイ | itch.io へ送る |
|---|---|---|---|
| `main` か `feat/…` へ push | ○ | — | — |
| プルリクエスト | ○ | ○ | — |
| Actions のタブから手動（CI） | ○ | ○ | — |
| `v0.1.0` のようなタグを push | ○ | ○ | ○ |

- 通しプレイは4台に分けて同時に走らせる。失敗した時だけ、撮った画像を7日間残す（実行のページの下の Artifacts）
- itch.io へ送るのは、**テストと通しプレイに通ったビルドそのもの**。送る前に作り直さない
- push のたびに通しプレイを回さないのは、非公開のリポジトリでは Actions の無料の時間に上限があるため。公開のリポジトリなら `ci.yml` の `e2e` の `if:` を外してよい

## 最初に1回だけ行うこと（人の作業）

1. itch.io でプロジェクトを作る。名前は `plain-pot-demo`、種類は **HTML**、公開範囲は **Draft**
2. itch.io の設定の API keys で鍵を作る
3. GitHub のリポジトリの Settings → Secrets and variables → Actions → **New repository secret** に、`BUTLER_API_KEY` の名前で登録する。**鍵はほかの所に書かない**

送り先は `shimara-today/plain-pot-demo`。変える時は、同じ画面の Variables に `ITCH_TARGET` を `ユーザー名/ゲーム名` の形で登録する。

鍵がない間は、タグを付けても送信だけを飛ばし、残りは成功になる。

## 公開の手順

1. `package.json` の `version` を上げ、コミットする（初回は `0.1.0` のまま）
2. 同じ版のタグを付けて push する。版が違うと、最初の段階で止まる

   ```sh
   git tag v0.1.0
   git push origin v0.1.0
   ```

3. Actions の **Release** が成功するのを待つ
4. **初回だけ**、itch.io の編集画面で、届いた `html5` を「This file will be played in the browser」にする。大きさは 1280×720、**Fullscreen button** と **Mobile friendly**（Landscape）をオン
5. Draft のまま、PCとスマホの実機で確かめる（[PLAYTEST.md](PLAYTEST.md)）
6. 公開範囲を Public にする

表紙と画面の画像は `promo/`。絵、音、コードに生成AIを使ったことを、itch.io の申告の欄に書く。

2回目からは 1〜3 だけで、ページの中身が入れ替わる。前の版に戻す時は、前の版のコミットから新しい番号の版を作って送る。

## 失敗した時

| 起きたこと | 見る所 |
|---|---|
| `check` が落ちた | 手元で `npm run check`。手元で通るなら、コミットし忘れたファイル |
| 通しプレイが落ちた | Artifacts の画像。手元では `npm run verify -- 検査の名前` |
| 通しプレイが「ならない」「押せる…がない」で、時々だけ落ちる | 機械が遅い。`tools/e2e.ts` の `SLOW`（CI では待つ時間が3倍）を上げる |
| butler の `sha256sum` が合わない | 配布物が変わった。itch.io の発表を確かめてから、`release.yml` の版と値を一緒に直す |
| タグの番号を間違えた | `git tag -d v0.1.0` と `git push origin :v0.1.0` で消して、付け直す |

## 使っている物の更新

Actions は、版の番号ではなくコミットの値で固定してある（後ろのコメントが版）。配布元が乗っ取られて中身が替わっても、影響を受けないようにするため。上げる時は、値とコメントを両方直し、`actionlint` で書式を見る。
