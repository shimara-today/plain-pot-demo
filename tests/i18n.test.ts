import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import type { Entry } from '../src/i18n/entry.ts';
import { ja, JA_PARTS } from '../src/i18n/ja/index.ts';
import { textsDoc } from '../tools/textsDoc.ts';

/** 物語の文でだけ使える言葉 */
const STORY_ONLY = ['狩り'];

/** docs/TERMS.md の表の「使わない言葉」の列 */
const banned = readFileSync('docs/TERMS.md', 'utf8')
  .split('\n')
  .filter((line) => line.startsWith('|') && !line.startsWith('|---') && !line.startsWith('| 用語'))
  .flatMap((line) => line.split('|')[4]!.trim().split('、').filter(Boolean));

const all = Object.entries(ja) as [string, Entry][];
const terms = JA_PARTS.terms as Record<string, Entry>;

test('用語表から、使わない言葉が読めている', () => {
  expect(banned).toContain('ブロック');
  expect(banned).toContain('狩り');
});

test.each(Object.keys(JA_PARTS))('%s の文章に、使わない言葉がない', (part) => {
  const words = part === 'story' ? banned.filter((w) => !STORY_ONLY.includes(w)) : banned;
  const found = Object.entries(JA_PARTS[part as keyof typeof JA_PARTS] as Record<string, Entry>).flatMap(([key, v]) =>
    words.filter((w) => v.text.includes(w)).map((w) => `${key}：${w}`),
  );
  expect(found).toEqual([]);
});

test('[用語] は用語のファイルにあり、{名前} の形が崩れていない', () => {
  for (const [key, v] of all) {
    for (const [, term] of v.text.matchAll(/\[([^\]]*)\]/g)) expect(Object.keys(terms), `${key} の [${term}]`).toContain(term);
    expect(v.text.replace(/\{\w+\}/g, '').replace(/\[[\w.]+\]/g, ''), key).not.toMatch(/[{}[\]]/);
    expect(v.where, key).toBeTruthy();
  }
});

test('用語の中では、値や他の用語を使わない（置き換えは1回だけ）', () => {
  const nested = Object.entries(terms).filter(([key, v]) => !key.endsWith('.about') && /[{[]/.test(v.text));
  expect(nested).toEqual([]);
});

test('名前が重ならない', () => {
  const keys = Object.values(JA_PARTS).flatMap((p) => Object.keys(p));
  expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual([]);
});

test('docs/TEXTS.md が最新（古ければ npm run texts）', () => {
  expect(readFileSync('docs/TEXTS.md', 'utf8')).toBe(textsDoc());
});
