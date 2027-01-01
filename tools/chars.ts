import { readFileSync } from 'node:fs';
import { EXTRA_LANGS, LANG_NAMES, type ExtraLang } from '../src/i18n/langs.ts';
import { matchLang, readLang, readTexts } from './textsCsv.ts';

/** フォントの組。latin はどの言語でも読み、names は言語の名前だけ、ほかは選ばれた言語の時だけ読む */
export const FONT_SETS = ['latin', 'names', 'ja', 'zh_hans', 'zh_hant', 'ko'] as const;
export type FontSet = (typeof FONT_SETS)[number];

/** フォントにない字。♡は図形で描く（ui/rich.ts） */
const DRAWN = new Set('♡');
/** 繁体の配布元には、全角の「，」などがない。「。」だけ位置がずれないように、まとめて names から出す */
const SIGNS = /[、。！％（），：？]/;
/** かな、漢字、ハングル、全角の記号。これ以外は latin に入れる */
const WIDE = /[\u3000-\u30ff\u3400-\u9fff\uac00-\ud7af\uff00-\uffef]/;

/** 「言語 / Language」と全角の空白は names に入れる */
const textOf = (lang: ExtraLang): string => [...matchLang(readTexts(), readLang(lang)).fresh].map(([key, text]) => (key === 'set.lang' ? '' : text)).join('').replaceAll('　', '');

/** 画面に出る可能性のある文字を、フォントの組ごとに分ける */
export function usedChars(): Record<FontSet, Set<string>> {
  const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
  const rows = readTexts();
  const ja = rows.map((r) => r.ja).join('') + readFileSync('src/assets/manifest.ts', 'utf8');
  const extra = Object.fromEntries(EXTRA_LANGS.map((lang) => [lang, textOf(lang)])) as Record<ExtraLang, string>;
  const pick = (text: string, wide: boolean) => new Set([...text].filter((c) => c >= ' ' && !DRAWN.has(c) && WIDE.test(c) === wide));
  // 設定の「言語 / Language」と、項目の間の全角の空白は、どの言語でも使う
  const names = Object.values(LANG_NAMES).join('') + rows.find((r) => r.key === 'set.lang')!.en + '　';
  const hant = pick(extra.zh_hant, true);
  const signs = [...hant].filter((c) => SIGNS.test(c));
  return {
    latin: pick([ascii, ja, ...rows.map((r) => r.en), names, ...Object.values(extra)].join(''), false),
    names: pick(names + signs.join(''), true),
    ja: pick(ja, true),
    zh_hans: pick(extra.zh_hans, true),
    zh_hant: new Set([...hant].filter((c) => !SIGNS.test(c))),
    ko: pick(extra.ko, true),
  };
}

/** tools/font_chars.txt の形。1行に1つの組 */
export const charLines = (used: Record<FontSet, Set<string>>): string => FONT_SETS.map((k) => `${k}\t${[...used[k]].sort().join('')}\n`).join('');
