import type { GearId } from './gear.ts';

/** 初期煮物：コースの最初にだけ選べる煮物（以前の名前は初期煮物）。枠を1つ使い、外せる。数値は tune.ts の style */
export type StyleId = 'guard' | 'blood' | 'staff' | 'smith' | 'fist' | 'last';
export const STYLE_IDS: readonly StyleId[] = ['guard', 'blood', 'staff', 'smith', 'fist', 'last'];
/** 一度に出る候補の数 */
export const STYLE_OFFER = 3;

/** 初期煮物ごとの、最初の装備。初期煮物を外しても変わらない */
export const STYLE_GEAR: Record<StyleId, readonly GearId[]> = {
  guard: ['sword', 'shield', 'shield', 'wand'],
  blood: ['sword', 'sword', 'shield', 'wand'],
  staff: ['sword', 'shield', 'wand', 'wand'],
  smith: ['sword', 'sword', 'shield', 'wand'],
  fist: ['sword', 'shield', 'wand'],
  last: ['sword', 'sword', 'shield', 'wand'],
};
