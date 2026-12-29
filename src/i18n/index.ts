/** 画面の文章を取り出す。文章は texts/*.csv に書き、texts.gen.ts は自動で作る */
import { ja } from './texts.gen.ts';

export type Key = keyof typeof ja;
/** 他の言語は、この形を埋める。抜けがあれば型検査で分かる（英語は M4） */
export type Lang = Record<Key, string>;

/** 今の言語の文章 */
const table: Lang = ja;

/** 文章の中の {名前} */
type Vars<S extends string> = S extends `${string}{${infer V}}${infer Rest}` ? V | Vars<Rest> : never;

type Args<K extends Key> = [Vars<(typeof ja)[K]>] extends [never] ? [] : [vars: Record<Vars<(typeof ja)[K]>, string | number>];

/** [用語] を置き換え、{名前} に値を入れる */
export function t<K extends Key>(key: K, ...[vars]: Args<K>): string {
  return table[key]
    .replace(/\[([\w.]+)\]/g, (_, term: Key) => table[term])
    .replace(/\{(\w+)\}/g, (all, name: string) => String((vars as Record<string, unknown> | undefined)?.[name] ?? all));
}
