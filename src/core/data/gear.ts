import type { MatId } from '../types.ts';

/** 作成できる装備と、最初の装備 */
export type BaseGearId = 'sword' | 'shield' | 'wand' | 'spike' | 'flame' | 'tonic';
/** 合成するとできる装備。もう一度は合成できない */
export type ForgedGearId = 'leather' | 'flint' | 'tusk' | 'cinder' | 'bone' | 'pray' | 'needle' | 'blaze' | 'blood';
export type GearId = BaseGearId | ForgedGearId | 'fist';

export const GEAR_IDS: readonly GearId[] = [
  'sword', 'shield', 'wand', 'spike', 'flame', 'tonic',
  'leather', 'flint', 'tusk', 'cinder', 'bone', 'pray', 'needle', 'blaze', 'blood',
  'fist',
];

/** 合わない素材で、別の装備に変える */
export const REFORGE: Partial<Record<GearId, Partial<Record<MatId, ForgedGearId>>>> = {
  sword: { hide: 'leather', core: 'flint' },
  shield: { fang: 'tusk', core: 'cinder' },
  wand: { fang: 'bone', hide: 'pray' },
  spike: { core: 'needle' },
  flame: { hide: 'blaze' },
  tonic: { fang: 'blood' },
};

const BASE_MATS: Record<BaseGearId | 'fist', readonly MatId[]> = {
  sword: ['fang'],
  shield: ['hide'],
  wand: ['core'],
  spike: ['fang', 'hide'],
  flame: ['fang', 'core'],
  tonic: ['hide', 'core'],
  fist: [],
};

/** 合成する前の装備。合成した物でなければ、そのまま */
export const baseOf = (k: GearId): GearId =>
  (Object.entries(REFORGE).find(([, to]) => Object.values(to).includes(k as ForgedGearId))?.[0] as GearId | undefined) ?? k;

/** 鍛錬に使える素材。合成した装備は、使った素材でも鍛錬できる。攻撃や守りの数値は tune.ts にある */
export const GEAR_MATS = { ...BASE_MATS } as Record<GearId, readonly MatId[]>;
for (const [from, to] of Object.entries(REFORGE))
  for (const [mat, k] of Object.entries(to)) GEAR_MATS[k] = [...BASE_MATS[from as BaseGearId], mat as MatId];

export const START_GEAR: readonly GearId[] = ['sword', 'sword', 'shield', 'wand'];
/** 装備の枠。壊れた装備も枠を使う。流儀で減ることがある */
export const GEAR_SLOTS = 6;

const RECIPES: Record<string, BaseGearId> = {
  'fang+hide': 'spike',
  'core+fang': 'flame',
  'core+hide': 'tonic',
};

/** 違う素材2つからできる装備。同じ素材なら null */
export function recipeOf(a: MatId, b: MatId): BaseGearId | null {
  return RECIPES[[a, b].sort().join('+')] ?? null;
}
