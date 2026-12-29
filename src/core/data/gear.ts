import type { MatId } from '../types.ts';

export interface GearDef {
  /** 修繕に使える素材 */
  mats: readonly MatId[];
  atk?: number;
  /** 敵全体への攻撃 */
  all?: number;
  block?: number;
  heal?: number;
}

export type GearId = 'sword' | 'shield' | 'wand' | 'spike' | 'flame' | 'tonic' | 'fist';

export const GEAR: Record<GearId, GearDef> = {
  sword: { mats: ['fang'], atk: 6 },
  shield: { mats: ['hide'], block: 8 },
  wand: { mats: ['core'], all: 4 },
  spike: { mats: ['fang', 'hide'], atk: 5, block: 6 },
  flame: { mats: ['fang', 'core'], atk: 12 },
  tonic: { mats: ['hide', 'core'], heal: 8, block: 3 },
  /** 素手。壊れない */
  fist: { mats: [], atk: 3 },
};

export const START_GEAR: readonly GearId[] = ['sword', 'sword', 'shield', 'wand'];
export const BASE_DURABILITY = 3;
/** 装備の枠。壊れた装備も枠を使う */
export const GEAR_SLOTS = 6;
/** 修繕するたびに増える最大耐久 */
export const REPAIR_BONUS = 1;

const RECIPES: Record<string, GearId> = {
  'fang+hide': 'spike',
  'core+fang': 'flame',
  'core+hide': 'tonic',
};

/** 違う素材2つからできる装備。同じ素材なら null */
export function recipeOf(a: MatId, b: MatId): GearId | null {
  return RECIPES[[a, b].sort().join('+')] ?? null;
}
