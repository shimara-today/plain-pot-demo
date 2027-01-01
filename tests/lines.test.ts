import { afterEach, expect, test } from 'vitest';
import { en, ja } from '../src/i18n/texts.gen.ts';
import { aboutOf, setLang, t, tr } from '../src/i18n/index.ts';
import { linesOf } from '../src/game/ui/lines.ts';

/** 1文字の幅を1として折り返す */
const fold = (text: string, wrap: number) => linesOf(text, wrap, (s) => s.length).map((l) => l.atoms.map((a) => a.s).join(''));
afterEach(() => setLang('ja'));

test('英語は、単語の途中で切らず、行の頭に空白や記号を置かない', () => {
  expect(fold('Gear attacks give more.', 12)).toEqual(['Gear attacks', 'give more.']);
  expect(fold('Attack all, now', 10)).toEqual(['Attack', 'all, now']);
  setLang('en');
  // 印の付いた数字や用語の後の記号も、離さない
  expect(fold(tr('style.blood.about', { heal: 2, down: 8 }), 20)).toEqual(['Gear attacks give', '♡+2. Max ♡-8.']);
});

test('日本語は文字ごとに切り、「。」を行の頭に置かない。項目は途中で切らない', () => {
  expect(fold('あいうえお。かき', 5)).toEqual(['あいうえお。', 'かき']);
  expect(fold('攻撃　守り　回復', 6)).toEqual(['攻撃　守り', '回復']);
  expect(fold('一\n二', 9)).toEqual(['一', '二']);
});

test('ほかの言語も、語の途中で切らず、行の頭や終わりに合わない記号を置かない', () => {
  expect(fold('Gelähmte Gegner greifen schwächer an', 16)).toEqual(['Gelähmte Gegner', 'greifen', 'schwächer an']);
  // フランス語は、記号の前に空白がある。離さない
  expect(fold('Encore une victoire !', 19)).toEqual(['Encore une', 'victoire !']);
  expect(fold('Objets : deux', 7)).toEqual(['Objets :', 'deux']);
  expect(fold('¡Has ganado otra vez!', 12)).toEqual(['¡Has ganado', 'otra vez!']);
  expect(fold('장비를 사용하면 내구가 줄어든다', 9)).toEqual(['장비를 사용하면', '내구가 줄어든다']);
  expect(fold('使用装备，耐久会减少', 4)).toEqual(['使用装备，', '耐久会减', '少']);
  expect(fold('一二三「四五」', 4)).toEqual(['一二三', '「四五」']);
});

test('1行に入らない長い語でも、止まらずに全部出す', () => {
  for (const wrap of [1, 3, 7]) expect(fold('Supercalifragilistic word', wrap).join('').replaceAll(' ', '')).toBe('Supercalifragilisticword');
});

test('言語を替えると、文も用語の説明も替わる', () => {
  setLang('en');
  expect([t('title'), aboutOf('block')[0], t('stewOf', { n: 2 })]).toEqual([en.title, 'Block', 'Stew 2']);
  setLang('ja');
  expect(t('title')).toBe(ja.title);
});

test('英語の文に、日本語の字が残っていない', () => {
  const left = Object.entries(en).filter(([k, v]) => k !== 'set.lang' && /[ぁ-んァ-ヶ一-龠、。「」（）：！？]/.test(v)).map(([k]) => k);
  expect(left).toEqual([]);
});
