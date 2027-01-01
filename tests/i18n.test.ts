import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { HEADER, parseCsv, PARTS, readRows, readTexts } from '../tools/textsCsv.ts';

/** 物語の文でだけ使える言葉 */
const STORY_ONLY = ['狩り'];

/** docs/TERMS.md の表の「使わない言葉」の列 */
const banned = readFileSync('docs/TERMS.md', 'utf8')
  .split('\n')
  .filter((line) => line.startsWith('|') && !line.startsWith('|---') && !line.startsWith('| 用語'))
  .flatMap((line) => line.split('|')[4]!.trim().split('、').filter(Boolean));

const all = readTexts();
const terms = new Set(all.filter((r) => r.part === 'terms').map((r) => r.key));
const holes = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

test('用語表から、使わない言葉が読めている', () => {
  expect(banned).toContain('ブロック');
  expect(banned).toContain('狩り');
});

test.each([...PARTS, 'guide'] as const)('%s の文章に、使わない言葉がない', (part) => {
  const words = part === 'story' ? banned.filter((w) => !STORY_ONLY.includes(w)) : banned;
  const found = [...all, ...readRows('guide')].filter((r) => r.part === part).flatMap((r) => words.filter((w) => r.ja.includes(w)).map((w) => `${r.key}：${w}`));
  expect(found).toEqual([]);
});

test('[用語] は用語のファイルにあり、{名前} の形が崩れていない', () => {
  for (const { key, ja, en } of all)
    for (const text of [ja, en]) {
      for (const [, term] of text.matchAll(/\[([^\]]*)\]/g)) expect([...terms], `${key} の [${term}]`).toContain(term);
      expect(text.replace(/\{\w+\}/g, '').replace(/\[[\w.]+\]/g, ''), key).not.toMatch(/[{}[\]]/);
    }
});

test('訳した文は、日本語と同じ {名前} を持つ', () => {
  for (const { key, ja, en } of all) if (en) expect(holes(en), key).toEqual(holes(ja));
});

test('用語の中では、値や他の用語を使わない（置き換えは1回だけ）', () => {
  const nested = all.filter((r) => r.part === 'terms' && !r.key.endsWith('.about') && /[{[]/.test(r.ja + r.en));
  expect(nested).toEqual([]);
});

test('CSVは、引用符、カンマ、改行、BOM、CRLFを読める', () => {
  expect(parseCsv('\uFEFFa,"b,c","d""e"\r\n"f\r\ng",,h\n')).toEqual([
    ['a', 'b,c', 'd"e'],
    ['f\ng', '', 'h'],
  ]);
  expect(parseCsv('a,b')).toEqual([['a', 'b']]);
  expect(() => parseCsv('a,"b')).toThrow('閉じていない');
});

test('CSVの形の誤りは、何行目かを付けて知らせる', () => {
  const read = (line: string) => () => readRows('ui', `${HEADER.join()}\n${line}\n`);
  expect(read('k,場面,文,,,')()).toMatchObject([{ key: 'k', ja: '文', jaChecked: false, en: '' }]);
  expect(read('k,場面,文,済,Text,')()).toMatchObject([{ jaChecked: true, en: 'Text', enChecked: false }]);
  expect(read(',,,,,')()).toEqual([]);
  expect(read('k,場面,文,○,,')).toThrow('2行目：監修の列');
  expect(read('k,場面,文,,Hello, world')).toThrow('監修の列');
  expect(read('k,場面,文,,,,x')).toThrow('列が多い');
  expect(read('k,場面,,,,')).toThrow('ja が空');
  expect(() => readRows('ui', 'key,where\n')).toThrow('1行目：見出し');
});

test('1文だけの説明は、「。」を付けない（監修済みの文章は除く）', () => {
  const found = all.filter((r) => !r.jaChecked && /^[^。\n]*。$/.test(r.ja)).map((r) => r.key);
  expect(found).toEqual([]);
});

test('英語の無限煮会は「Endless Stew」。短い「Endless」は、狭い所の番号だけ', () => {
  const short = all.filter((r) => /Endless(?! Stew)/.test(r.en)).map((r) => r.key);
  expect(short).toEqual(['stewExtra.short']);
});
