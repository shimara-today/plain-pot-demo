import type { MatId } from '../types.ts';

export type Series = MatId | 'mix';
export type Rank = 1 | 2 | 3;
export type RelicId = `${Series}${Rank}`;

export const SERIES: readonly Series[] = ['fang', 'hide', 'core', 'mix'];
export const RANKS: readonly Rank[] = [1, 2, 3];
export const RELIC_IDS: readonly RelicId[] = SERIES.flatMap((s) => RANKS.map((r): RelicId => `${s}${r}`));
export const RELIC_SLOTS = 3;

/** 同じ煮物を重ねて持っている数。追い煮では、数だけ効果が増える */
export const countOf = (relics: readonly RelicId[], id: RelicId): number => relics.filter((x) => x === id).length;

export function relicParts(id: RelicId): { series: Series; rank: Rank } {
  return { series: id.slice(0, -1) as Series, rank: Number(id.slice(-1)) as Rank };
}

