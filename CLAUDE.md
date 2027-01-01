# 素釜
- 計画は .mynote/PLAN.md（Git管理外）。今の段階の範囲だけを実装する
- Phaser 4 を使う。Phaserのコードを書く前に
  node_modules/phaser/skills/ の該当する SKILL.md を読む
- src/core は Phaser、DOM、保存、Math.random を使わない
- 数値は src/core/data（変えて試す値は tune.ts）、文章は src/i18n（デバッグ画面だけは src/debug）、素材は src/assets/manifest.ts に置く
- 用語は docs/TERMS.md にそろえる。画面の文章は src/i18n/texts の4つのCSVに置く（texts.gen.ts は自動で作るので直さない）。ja と en を必ず両方書く
- ほかの7言語の訳は src/i18n/texts/lang に置く。普段は訳も確認も省き、大きな更新（v0.2.0 など）の前にだけそろえて確かめる（docs/DEVELOPMENT.md の「ほかの言語」）。訳がない間は英語で出る
- 絵の説明書の文は src/i18n/texts/guide.csv。文か、出てくる画面を変えたら npm run guide
- 監修の列（ja監修、en監修）が「済」の文章は勝手に変えない
- 文章のCSVを変えたら npm run texts、仮素材の文字を変えたら npm run fonts でフォントを作り直す
- 変更後は npm run check（型検査、テスト、ビルド）を通す
- 画面を変えたら npm run e2e（通しプレイと画面の撮影）も通す。文字のはみ出しと重なりは、日本語と英語の両方で調べる
- 「押せるか」「何ができるか」の判断は src/core に置き、画面に書かない。テストの足し方は docs/TESTING.md
- 不具合は、先に失敗するテストを書いてから直す
- 改修の後の確認は check-changes スキルの手順で行う（まとめて実行するのは npm run verify）
- ルールを変えたら npm run simulate の結果を docs/BALANCE.md に残す
- 特殊なレリックを変えたら docs/PLAYTEST.md の表も確かめる
- 画面を作り直す時、children.removeAll() は物を消さない。1つずつ destroy() する
- 追加したい案は docs/IDEAS.md に書く
