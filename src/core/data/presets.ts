/** 無限煮会入口のデフォルト記録。強さは `npm run simulate -- 100 '{}' presets` で合わせる */
import type { CourseRecord } from '../progress.ts';
import type { Gear, Plus } from '../types.ts';
import type { GearId } from './gear.ts';
import { STEWS } from './extra.ts';
import type { RelicId } from './relics.ts';
import type { StyleId } from './styles.ts';
import { DEFAULT_TUNE } from './tune.ts';

export type PresetId = 'attack' | 'guard' | 'jar';
export const PRESET_IDS: readonly PresetId[] = ['attack', 'guard', 'jar'];

/** 鍛え終えた装備。up は、元の耐久から増えた分 */
const gear = (id: number, k: GearId, lv: number, max: number, extra: { plus?: Plus; inside?: Gear[] } = {}): Gear => ({
  id,
  k,
  d: max,
  max,
  up: max - DEFAULT_TUNE.gear[k].d,
  lv,
  ...extra,
});

/** 煮会3に勝ったコース。煮物は、重ねた数だけ同じ物を並べて付ける */
const record = (style: StyleId, relics: readonly [RelicId, number][], chest: Gear[]): CourseRecord => ({
  // 煮会は3つ。煮物が3種に足りなければ、くり返す
  stews: Array.from({ length: STEWS }, (_, i) => ({ win: true, fight: 7, turns: 22 + i * 4, relic: relics[i % relics.length]![0] })),
  owned: relics.map(([id]) => id),
  equipped: relics.flatMap(([id, n]) => Array<RelicId>(n).fill(id)),
  counts: Object.fromEntries(relics),
  style,
  styleOn: true,
  bonusHp: 6,
  lost: 0,
  chest,
});

export const PRESETS: Record<PresetId, CourseRecord> = {
  attack: record(
    'blood',
    [['fang1', 2], ['fang3', 1], ['mix3', 1]],
    [gear(1, 'blaze', 5, 10), gear(2, 'flint', 4, 10), gear(3, 'flame', 4, 10), gear(4, 'bone', 4, 10), gear(5, 'tusk', 4, 10), gear(6, 'blood', 4, 10)],
  ),
  guard: record(
    'guard',
    [['hide1', 2], ['hide3', 1], ['hide2', 1]],
    [gear(1, 'needle', 2, 6), gear(2, 'tusk', 2, 6), gear(3, 'shield', 1, 5), gear(4, 'shield', 1, 5), gear(5, 'sword', 0, 5), gear(6, 'wand', 0, 5)],
  ),
  jar: record(
    'smith',
    [['core3', 1], ['mix1', 2], ['mix3', 1]],
    [
      gear(1, 'keepJar', 0, 10, { inside: [gear(7, 'blaze', 4, 10), gear(8, 'needle', 4, 10), gear(9, 'cinder', 4, 10)] }),
      gear(2, 'flame', 4, 11),
      gear(3, 'tusk', 4, 11),
      gear(4, 'bone', 4, 11),
      gear(5, 'blood', 4, 11),
      gear(6, 'shield', 4, 11),
    ],
  ),
};
