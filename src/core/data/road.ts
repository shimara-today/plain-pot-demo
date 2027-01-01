/** 無限煮会の、行き先と小イベント */
import type { EnemyId } from './enemies.ts';

export interface Foe {
  k: EnemyId;
  /** 強敵。体力と攻撃が高く、変わり種を必ず落とし、煮物や壺も落とす */
  strong?: true;
}

export type EventId = 'peddler' | 'spring' | 'forge' | 'oddPot';
export const EVENT_IDS: readonly EventId[] = ['peddler', 'spring', 'forge', 'oddPot'];

export type EventOption = 'fang' | 'hide' | 'core' | 'drink' | 'gather' | 'jar' | 'hammer' | 'taste' | 'pass';

/** 行商で、変わり種1つに替える素材の数 */
export const PEDDLER_COST = 2;

/** 出来事ごとの、選べること */
export const EVENTS: Record<EventId, readonly EventOption[]> = {
  peddler: ['fang', 'hide', 'core', 'jar', 'pass'],
  spring: ['drink', 'gather'],
  forge: ['hammer', 'pass'],
  oddPot: ['taste', 'pass'],
};

export type Road = { foes: Foe[] } | { event: EventId };

export const WEAK_FOES: readonly EnemyId[] = ['slime', 'wolf'];
export const MID_FOES: readonly EnemyId[] = ['boar', 'turtle', 'lizard'];

/** 何戦目かで変わる、敵の組の形。w は弱い敵、m は中くらいの敵、s は強敵 */
export const GROUPS: readonly (readonly string[])[] = [
  ['ww', 'm'],
  ['mw', 'www'],
  ['sw', 'mm', 'mww'],
  ['sww', 'mmw', 'sm'],
];
