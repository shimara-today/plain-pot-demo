/** 画面の文章1件。言語ごとに、同じ名前（キー）で持つ */
export interface Entry<T extends string = string> {
  /** {n} には値が入り、[block] は用語に置き換わる */
  text: T;
  /** 使う場面 */
  where: string;
  /** 監修が済んでいたら true */
  checked: boolean;
}

export const e = <const T extends string>(text: T, where: string, checked = false): Entry<T> => ({ text, where, checked });

/** 文章の中の {名前} */
export type Vars<S extends string> = S extends `${string}{${infer V}}${infer Rest}` ? V | Vars<Rest> : never;
