import type { Entry, Vars } from './entry.ts';
import { ja } from './ja/index.ts';

export type Key = keyof typeof ja;
/** 他の言語は、この形を埋める。抜けがあれば型検査で分かる（英語は M4） */
export type Lang = Record<Key, Entry>;

/** 今の言語の文章 */
const table: Lang = ja;

type Args<K extends Key> = [Vars<(typeof ja)[K]['text']>] extends [never]
  ? []
  : [vars: Record<Vars<(typeof ja)[K]['text']>, string | number>];

/** [用語] を置き換え、{名前} に値を入れる */
export function t<K extends Key>(key: K, ...[vars]: Args<K>): string {
  return table[key].text
    .replace(/\[([\w.]+)\]/g, (_, term: Key) => table[term].text)
    .replace(/\{(\w+)\}/g, (all, name: string) => String((vars as Record<string, unknown> | undefined)?.[name] ?? all));
}
