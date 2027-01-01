/** 選べる言語。自動で作るファイルを読まないので、文章を作る道具（tools/textsCsv.ts）からも使える */

/** src/i18n/texts/lang/ に訳を置く言語。日本語と英語は、元の4つのCSVに書く */
export const EXTRA_LANGS = ['zh_hans', 'zh_hant', 'ko', 'es', 'pt_br', 'fr', 'de'] as const;
export type ExtraLang = (typeof EXTRA_LANGS)[number];
export type Lang = 'ja' | 'en' | ExtraLang;
/** 言語の画面に並べる順 */
export const LANGS: readonly Lang[] = ['ja', 'en', ...EXTRA_LANGS];
/** 選ぶ時の名前。どの言語の画面でも同じに出すので、CSVには置かない */
export const LANG_NAMES: Record<Lang, string> = {
  ja: '日本語', en: 'English', zh_hans: '简体中文', zh_hant: '繁體中文', ko: '한국어',
  es: 'Español', pt_br: 'Português (Brasil)', fr: 'Français', de: 'Deutsch',
};

/** 訳だけを持つ言語か */
export const isExtraLang = (lang: Lang): lang is ExtraLang => (EXTRA_LANGS as readonly Lang[]).includes(lang);

/** HTML の lang に書く形（pt-br など） */
export const tagOf = (lang: Lang): string => lang.replace('_', '-');

/** 端末の言語の並び（navigator.languages）から、初めに勧める言語を選ぶ */
export function guessLang(tags: readonly string[]): Lang {
  for (const tag of tags) {
    const parts = tag.toLowerCase().split('-');
    const [main] = parts;
    if (main === 'zh') return parts.some((p) => ['hant', 'tw', 'hk', 'mo'].includes(p)) ? 'zh_hant' : 'zh_hans';
    const found = LANGS.find((lang) => lang.split('_')[0] === main);
    if (found) return found;
  }
  return 'en';
}
