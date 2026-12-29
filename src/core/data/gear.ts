import type { MatId } from '../types.ts';

export type GearId = 'sword' | 'shield' | 'wand' | 'spike' | 'flame' | 'tonic' | 'fist';
export const GEAR_IDS: readonly GearId[] = ['sword', 'shield', 'wand', 'spike', 'flame', 'tonic', 'fist'];

/** 修繕に使える素材。攻撃や守りの数値は tune.ts にある */
export const GEAR_MATS: Record<GearId, readonly MatId[]> = {
  sword: ['fang'],
  shield: ['hide'],
  wand: ['core'],
  spike: ['fang', 'hide'],
  flame: ['fang', 'core'],
  tonic: ['hide', 'core'],
  fist: [],
};

export const START_GEAR: readonly GearId[] = ['sword', 'sword', 'shield', 'wand'];
/** 装備の枠。壊れた装備も枠を使う */
export const GEAR_SLOTS = 6;

const RECIPES: Record<string, GearId> = {
  'fang+hide': 'spike',
  'core+fang': 'flame',
  'core+hide': 'tonic',
};

/** 違う素材2つからできる装備。同じ素材なら null */
export function recipeOf(a: MatId, b: MatId): GearId | null {
  return RECIPES[[a, b].sort().join('+')] ?? null;
}
