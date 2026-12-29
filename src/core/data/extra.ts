/** 追い煮（4煮目から）の決まり。数値は tune.ts の extra */
import type { MatId } from '../types.ts';

/** 1コースの基本の煮の数。これより先が追い煮 */
export const STEWS = 3;
export const isExtra = (stew: number): boolean => stew > STEWS;

/** 上質な素材で付く補正 */
export const FINE_PLUS = { fang: 'atk', hide: 'block', core: 'heal' } as const satisfies Record<MatId, string>;

/** 違う素材2つの混ぜ鍛錬で付く補正。名前は素材を abc 順に並べた物 */
export const MIX_PLUS = { 'fang+hide': 'thorns', 'core+fang': 'all', 'core+hide': 'heal' } as const;
export const mixOf = (a: MatId, b: MatId): (typeof MIX_PLUS)[keyof typeof MIX_PLUS] | null =>
  MIX_PLUS[[a, b].sort().join('+') as keyof typeof MIX_PLUS] ?? null;
