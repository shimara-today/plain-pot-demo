import type { MatId } from '../types.ts';
import { isExtra } from './extra.ts';

export type Series = MatId | 'mix';
export type Rank = 1 | 2 | 3;
export type RelicId = `${Series}${Rank}`;

export const SERIES: readonly Series[] = ['fang', 'hide', 'core', 'mix'];
export const RANKS: readonly Rank[] = [1, 2, 3];
export const RELIC_IDS: readonly RelicId[] = SERIES.flatMap((s) => RANKS.map((r): RelicId => `${s}${r}`));
export const RELIC_SLOTS = 3;
/** 付けられる煮物の数。無限煮会では、煮会の番号と同じだけ（9つまで） */
export const relicSlots = (stew: number): number => (isExtra(stew) ? Math.min(9, stew) : RELIC_SLOTS);
/** 強敵が落とす煮物の、★1、★2、★3の出やすさ（％） */
export const DROP_RANKS: readonly [Rank, number][] = [[1, 60], [2, 30], [3, 10]];

/** 同じ煮物を重ねて持っている数。無限煮会では、数だけ効果が増える */
export const countOf = (relics: readonly RelicId[], id: RelicId): number => relics.filter((x) => x === id).length;

/** 重ねた数から、効果の大きさが変わる煮物。ほかの煮物は、数がそのまま大きさ */
const VALUES: Partial<Record<RelicId, (n: number) => number>> = {
  /** 敵を倒した時の回復 */
  fang2: (n) => 3 * n,
  /** 最初の攻撃の倍率 */
  fang3: (n) => n + 1,
  /** 最大体力の増加 */
  hide1: (n) => 6 * n,
  /** 最初に持つ核 */
  core1: (n) => 2 * n,
  /** 作成した装備の耐久（持っている時） */
  core2: (n) => 4 + n,
  /** 2個目からの、鍛錬の最大耐久の追加 */
  core3: (n) => Math.max(0, n - 1),
};

/** 煮物を n 個持った時の、効果の大きさ。戦い、小釜、画面の説明は、必ずここを通す */
export const relicValue = (id: RelicId, n: number): number => VALUES[id]?.(n) ?? n;

