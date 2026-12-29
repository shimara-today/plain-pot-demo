import type { GearId } from './gear.ts';

/** 流儀：コースの最初に選ぶ遊び方の型。数値は tune.ts の style */
export type StyleId = 'guard' | 'blood' | 'staff' | 'smith' | 'fist' | 'last';
export const STYLE_IDS: readonly StyleId[] = ['guard', 'blood', 'staff', 'smith', 'fist', 'last'];
/** 一度に出る候補の数 */
export const STYLE_OFFER = 3;

/** 流儀ごとの、最初の装備 */
export const STYLE_GEAR: Record<StyleId, readonly GearId[]> = {
  guard: ['sword', 'shield', 'shield', 'wand'],
  blood: ['sword', 'sword', 'shield', 'wand'],
  staff: ['sword', 'shield', 'wand', 'wand'],
  smith: ['sword', 'sword', 'shield', 'wand'],
  fist: ['sword', 'shield', 'wand'],
  last: ['sword', 'sword', 'shield', 'wand'],
};
