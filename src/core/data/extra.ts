/** 無限煮会（無限煮会4から）の決まり。数値は tune.ts の extra */
import { pairKey, type MatId, type PlusKey, type TraitId } from '../types.ts';

/** 1コースの基本の煮会の数。これより先が無限煮会 */
export const STEWS = 3;
export const isExtra = (stew: number): boolean => stew > STEWS;

/** 変わり種の性質で付く補正 */
export const TRAIT_PLUS = { sharp: 'atk', hard: 'block', heal: 'heal', thorn: 'thorns', burst: 'all' } as const satisfies Record<TraitId, PlusKey>;

/** 違う素材2つの強化鍛錬で付く補正。名前は素材を abc 順に並べた物 */
export const MIX_PLUS = { 'fang+hide': 'thorns', 'core+fang': 'all', 'core+hide': 'heal' } as const;
export const mixOf = (a: MatId, b: MatId): (typeof MIX_PLUS)[keyof typeof MIX_PLUS] | null =>
  MIX_PLUS[pairKey(a, b) as keyof typeof MIX_PLUS] ?? null;
