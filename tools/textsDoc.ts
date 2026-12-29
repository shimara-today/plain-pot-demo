import type { Entry } from '../src/i18n/entry.ts';
import { JA_PARTS } from '../src/i18n/ja/index.ts';

const PARTS: Record<keyof typeof JA_PARTS, string> = {
  terms: '用語と名前',
  rules: '効果と遊び方の説明',
  ui: 'ボタン、見出し、数の表示',
  story: '物語の文',
};

const cell = (s: string) => s.replaceAll('|', '\\|').replaceAll('\n', '⏎');

/** 監修用の一覧（docs/TEXTS.md の中身） */
export function textsDoc(): string {
  const out = [
    '# 画面の文章の一覧',
    '',
    '`npm run texts` で作る。直接は直さず、`src/i18n/ja/` を直して作り直す。監修が済んだ文は、3つ目の引数を `true` にする。',
    '',
    '`{n}` には値が入り、`[block]` は用語に置き換わる。⏎ は改行。',
  ];
  for (const [part, title] of Object.entries(PARTS)) {
    const entries = Object.entries(JA_PARTS[part as keyof typeof PARTS]) as [string, Entry][];
    const done = entries.filter(([, v]) => v.checked).length;
    out.push('', `## ${title}（src/i18n/ja/${part}.ts、監修済み ${done}/${entries.length}）`, '', '| 名前 | 文章 | 使う場面 | 監修 |', '|---|---|---|---|');
    for (const [key, v] of entries) out.push(`| ${key} | ${cell(v.text)} | ${cell(v.where)} | ${v.checked ? '済' : ''} |`);
  }
  return `${out.join('\n')}\n`;
}
