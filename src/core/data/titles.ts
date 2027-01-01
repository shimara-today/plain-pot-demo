/** 称号：変わった勝ち方で手に入る。1つだけ付けられる。効果の数値は tune.ts の title */
export type TitleId = 'bare' | 'unhurt' | 'keeper' | 'plain' | 'deep';
export const TITLE_IDS: readonly TitleId[] = ['bare', 'unhurt', 'keeper', 'plain', 'deep'];
/** 「底なしの狩人」になる煮会 */
export const DEEP_STEW = 7;
