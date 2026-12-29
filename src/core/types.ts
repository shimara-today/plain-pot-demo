import type { EnemyId } from './data/enemies.ts';
import type { GearId } from './data/gear.ts';
import type { RelicId } from './data/relics.ts';
import type { Tune } from './data/tune.ts';

export type MatId = 'fang' | 'hide' | 'core';
export const MAT_IDS: readonly MatId[] = ['fang', 'hide', 'core'];
export type Mats = Record<MatId, number>;

export interface Gear {
  id: number;
  k: GearId;
  d: number;
  max: number;
}

export interface Hero {
  hp: number;
  max: number;
  block: number;
}

export interface Enemy {
  id: number;
  k: EnemyId;
  hp: number;
  max: number;
  /** 次の行動の番号 */
  step: number;
  guard: number;
  /** 守りで防がれた分。次のターンの攻撃がこれだけ下がる */
  weak: number;
}

export interface Battle {
  enemies: Enemy[];
  turn: number;
  /** この戦闘でまだ攻撃していない */
  fresh: boolean;
}

export interface Stats {
  repair: number;
  craft: number;
  turns: number;
  broke: number;
  uses: number;
}

export interface Run {
  tune: Tune;
  /** コースの何煮目か（1から） */
  stew: number;
  seed: number;
  /** 乱数の内部状態 */
  r: number;
  nextId: number;
  relics: RelicId[];
  mats: Mats;
  gear: Gear[];
  heroes: Hero[];
  path: EnemyId[][];
  /** 何戦目か（1から） */
  fight: number;
  phase: 'battle' | 'camp' | 'pot';
  win: boolean;
  battle: Battle | null;
  loot: MatId[];
  revived: boolean;
  stats: Stats;
}

export type Action =
  /** gearId が 0 なら素手 */
  | { type: 'useGear'; gearId: number; targetId: number }
  | { type: 'repair'; mat: MatId; gearId: number }
  /** 枠が満杯のときは、上書きする装備の replaceId が必要 */
  | { type: 'craft'; a: MatId; b: MatId; replaceId?: number }
  /** 装備を捨てる。素材には戻らない */
  | { type: 'discard'; gearId: number }
  /** 装備を隣と入れ替える */
  | { type: 'moveGear'; gearId: number; by: -1 | 1 }
  | { type: 'leaveCamp' };

/** 起きたこと。hp などは、その時点での結果の値 */
export type GameEvent =
  | { type: 'useGear'; gearId: number; k: GearId; d: number }
  | { type: 'hit'; enemyId: number; dmg: number; guarded: number; hp: number; guard: number }
  | { type: 'block'; amount: number; block: number }
  | { type: 'heal'; amount: number; hp: number }
  | { type: 'gearBroke'; gearId: number }
  | { type: 'enemyAttack'; enemyId: number; dmg: number; blocked: number; hp: number; block: number }
  | { type: 'weaken'; enemyId: number; amount: number }
  | { type: 'enemyGuard'; enemyId: number; amount: number }
  | { type: 'enemyCharge'; enemyId: number }
  | { type: 'revive'; hp: number }
  | { type: 'win'; loot: MatId[]; hp: number; boss: boolean }
  | { type: 'lose' }
  | { type: 'repaired'; gearId: number }
  | { type: 'crafted'; gearId: number; k: GearId; replacedId: number | null }
  | { type: 'discarded'; gearId: number }
  | { type: 'moved'; gearId: number }
  | { type: 'battleStart'; fight: number };
