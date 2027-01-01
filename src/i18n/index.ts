/** 画面の文章を取り出す。文章は texts/*.csv に書き、texts.gen.ts と lang/*.gen.ts は自動で作る */
import { isExtraLang, type ExtraLang, type Lang } from './langs.ts';
import { en, ja } from './texts.gen.ts';

export type Key = keyof typeof ja;
/** 日本語と英語は、この形を必ず埋める。抜けがあれば型検査で分かる */
type Table = Record<Key, string>;
/** 読み終わった言語。足した言語は、選ばれた時に loadTexts() で読む */
const tables: Partial<Record<Lang, Table>> & { ja: Table; en: Table } = { ja, en };

const LOADERS: Record<ExtraLang, () => Promise<{ texts: Partial<Table> }>> = {
  zh_hans: () => import('./lang/zh_hans.gen.ts'),
  zh_hant: () => import('./lang/zh_hant.gen.ts'),
  ko: () => import('./lang/ko.gen.ts'),
  es: () => import('./lang/es.gen.ts'),
  pt_br: () => import('./lang/pt_br.gen.ts'),
  fr: () => import('./lang/fr.gen.ts'),
  de: () => import('./lang/de.gen.ts'),
};
/** 言語の文章を読む。訳のない文は英語のままにする */
export async function loadTexts(lang: Lang): Promise<void> {
  if (isExtraLang(lang)) tables[lang] ??= { ...en, ...(await LOADERS[lang]()).texts };
}

/** 今の言語の文章 */
let table: Table = ja;
/** 言語を替える。画面は、この後で描き直す。まだ読んでいない言語なら英語にする */
export function setLang(lang: Lang): void {
  table = tables[lang] ?? en;
}

/** 文章の中の {名前} */
type Vars<S extends string> = S extends `${string}{${infer V}}${infer Rest}` ? V | Vars<Rest> : never;

type Args<K extends Key> = [Vars<(typeof ja)[K]>] extends [never] ? [] : [vars: Record<Vars<(typeof ja)[K]>, string | number>];

const fill = (text: string, vars: Record<string, unknown> | undefined, put: (v: string) => string): string =>
  text.replace(/\{(\w+)\}/g, (all, name: string) => put(String(vars?.[name] ?? all)));

/** [用語] を置き換え、{名前} に値を入れる */
export function t<K extends Key>(key: K, ...[vars]: Args<K>): string {
  return fill(table[key].replace(/\[([\w.]+)\]/g, (_, term: Key) => table[term]), vars, (v) => plain(v));
}

/** 印付きの文の中の、変わる数字と、説明のある用語。ui/rich.ts が読む */
export const NUM = '\u0001';
export const TERM = '\u0002';
export const END = '\u0003';

const hasAbout = (term: string): boolean => `${term}.about` in table;
/** 用語と、その説明 */
export const aboutOf = (term: string): [name: string, about: string] => [term, `${term}.about`].map((k) => (t as (key: string) => string)(k)) as [string, string];

/**
 * t() と同じ文に、強調する所の印を付けて返す。rich() で描く。
 * 変わる数字（前の + - × も含む）と、説明のある用語に印が付く
 */
export function tr<K extends Key>(key: K, ...[vars]: Args<K>): string {
  const text = table[key]
    .replace(/([+\-×]?)\{(\w+)\}/g, (all, sign: string, name: string) => {
      const v = String((vars as Record<string, unknown> | undefined)?.[name] ?? all);
      return /^\d/.test(v) ? `${NUM}${sign}${v}${END}` : sign + v;
    })
    .replace(/\[([\w.]+)\]/g, (_, term: Key) => (hasAbout(term) ? `${TERM}${term}:${table[term]}${END}` : table[term]));
  return text;
}

/** 印を取り除く */
export const plain = (s: string): string => s.replace(/\u0002[\w.]+:/g, '').replace(/[\u0001\u0003]/g, '');
