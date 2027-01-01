import { afterEach, describe, expect, test } from 'vitest';
import { loadTexts, setLang, t } from '../src/i18n/index.ts';
import { EXTRA_LANGS, guessLang, LANG_NAMES, LANGS, tagOf } from '../src/i18n/langs.ts';
import { en } from '../src/i18n/texts.gen.ts';
import { LANG_HEADER, matchLang, readLang, readRows, readTexts, wrongIn } from '../tools/textsCsv.ts';

const rows = readTexts();
afterEach(() => setLang('ja'));

test('端末の言語から、勧める言語を選ぶ', () => {
  const cases: [string[], string][] = [
    [['ja-JP', 'en'], 'ja'], [['en-GB'], 'en'], [['zh-CN'], 'zh_hans'], [['zh'], 'zh_hans'], [['zh-TW'], 'zh_hant'], [['zh-Hant-HK'], 'zh_hant'], [['zh-Hans-SG'], 'zh_hans'],
    [['ko'], 'ko'], [['es-MX'], 'es'], [['pt-PT'], 'pt_br'], [['fr-CA'], 'fr'], [['de-AT'], 'de'], [['it', 'fr'], 'fr'], [['it'], 'en'], [[], 'en'],
  ];
  for (const [tags, want] of cases) expect(guessLang(tags), tags.join()).toBe(want);
  expect(tagOf('pt_br')).toBe('pt-br');
  expect(Object.keys(LANG_NAMES).sort()).toEqual([...LANGS].sort());
});

test('訳がない文と古い訳を見つけ、使わない。形が崩れた訳は止める', () => {
  const two = readRows('ui', '名前,使う場面,ja,ja監修,en,en監修\na,場面,あ{n},,A {n},\nb,場面,い,,B,\nc,場面,[hp],,[hp],\n');
  const read = (body: string) => matchLang(two, readLang('de', `${LANG_HEADER.join()}\n${body}\n`));
  expect(read('a,A {n},Ä {n},\nb,Old,Bäh,\nx,X,X,')).toEqual({ fresh: new Map([['a', 'Ä {n}']]), missing: ['c'], old: ['b', 'x'] });
  expect(() => read('a,A {n},Ä,')).toThrow('a：{名前}');
  expect(() => read('c,[hp],[mp],')).toThrow('元の文にない用語');
  expect(() => read('c,[hp],[hp,')).toThrow('かっこ');
  expect(() => read('a,A {n},Ä {n},○')).toThrow('監修');
  expect(() => read('a,A {n},Ä {n},\na,A {n},Ä {n},')).toThrow('2回');
  expect(wrongIn(two[0]!, '{n}')).toBe('');
});

/** その言語にあるはずのない字 */
const FOREIGN: Record<(typeof EXTRA_LANGS)[number], RegExp> = {
  zh_hans: /[ぁ-んァ-ヶ가-힣體戰鬥裝備傷擊]/, zh_hant: /[ぁ-んァ-ヶ가-힣体战斗装备伤击]/, ko: /[ぁ-んァ-ヶ一-龠]/,
  es: /[぀-ヿ一-龠가-힣＀-￯]/, pt_br: /[぀-ヿ一-龠가-힣＀-￯]/, fr: /[぀-ヿ一-龠가-힣＀-￯]/, de: /[぀-ヿ一-龠가-힣＀-￯]/,
};

describe.each(EXTRA_LANGS)('%s', (lang) => {
  const { fresh } = matchLang(rows, readLang(lang), lang);

  test('ほかの言語の字が混ざっていない', () => {
    expect([...fresh].filter(([k, v]) => k !== 'set.lang' && FOREIGN[lang].test(v)).map(([k, v]) => `${k}：${v}`)).toEqual([]);
  });

  test('行の数が、元の文より増えていない', () => {
    const count = (s: string) => s.split('\n').length;
    expect(rows.filter((r) => count(fresh.get(r.key) ?? '') > Math.max(count(r.en), count(r.ja))).map((r) => r.key)).toEqual([]);
  });

  test('選ぶと訳が出て、訳がない文は英語で出る', async () => {
    setLang(lang);
    await loadTexts(lang);
    setLang(lang);
    for (const key of ['title', 'stew', 'rotate', 'custom.note'] as const) expect(t(key)).toBe(fresh.get(key) ?? en[key]);
  });
});

test('読んでいない言語は、英語で出る', () => {
  setLang('xx' as 'de');
  expect(t('rotate')).toBe(en.rotate);
});
