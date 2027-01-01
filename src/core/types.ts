import type { EnemyId } from './data/enemies.ts';
import type { EventId, EventOption, Road } from './data/road.ts';
import type { GearId } from './data/gear.ts';
import type { RelicId } from './data/relics.ts';
import type { StyleId } from './data/styles.ts';
import type { Tune } from './data/tune.ts';

export type MatId = 'fang' | 'hide' | 'core';
export const MAT_IDS: readonly MatId[] = ['fang', 'hide', 'core'];
export type Mats = Record<MatId, number>;

/** 違う素材2つの組 */
export const MAT_PAIRS: readonly (readonly [MatId, MatId])[] = [['fang', 'hide'], ['fang', 'core'], ['hide', 'core']];
/** 順番によらない、素材2つの名前（abc 順） */
export const pairKey = (a: MatId, b: MatId): string => [a, b].sort().join('+');

/** 上質な素材と混ぜ鍛錬で付く補正 */
/** 並びは、画面に出す順 */
export const PLUS_KEYS = ['atk', 'all', 'heal', 'block', 'thorns'] as const;
export type PlusKey = (typeof PLUS_KEYS)[number];
export type Plus = Partial<Record<PlusKey, number>>;

export interface Gear {
  id: number;
  k: GearId;
  d: number;
  max: number;
  /** 鍛錬とごった煮で増えた最大耐久。合成しても残る */
  up: number;
  /** 鍛錬と合成で上がった段。効くのは追い煮から */
  lv: number;
  plus?: Plus;
}

export interface Hero {
  hp: number;
  max: number;
  block: number;
  /** 攻撃を受けるたび、相手に返すダメージ。戦の間は続く */
  thorns: number;
  /** 次の攻撃が下がる量 */
  weak: number;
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
  /** 体力が半分になり、後半の動きに切り替わった */
  half: boolean;
  strong?: true;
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
  reforge: number;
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
  style: StyleId | null;
  mats: Mats;
  /** 上質な素材。追い煮でだけ手に入る */
  fine: Mats;
  gear: Gear[];
  heroes: Hero[];
  /** 戦ごとの敵。追い煮では、選んだ後に埋まる（出来事なら空のまま） */
  path: EnemyId[][];
  /** 追い煮の、次の行き先の候補。ボス戦の前は空 */
  road: Road[];
  /** 起きている出来事 */
  event: EventId | null;
  /** 何戦目か（1から） */
  fight: number;
  phase: 'battle' | 'camp' | 'road' | 'event' | 'pot';
  win: boolean;
  battle: Battle | null;
  loot: MatId[];
  lootFine: MatId[];
  /** 起き上がった回数 */
  revived: number;
  stats: Stats;
}

export type Action =
  /** gearId が 0 なら素手 */
  | { type: 'useGear'; gearId: number; targetId: number }
  /** fine は、使う素材のうち上質な物の数 */
  | { type: 'repair'; mat: MatId; gearId: number; fine?: number }
  /** 合わない素材で、別の装備に変える */
  | { type: 'reforge'; mat: MatId; gearId: number; fine?: number }
  /** 枠が満杯のときは、上書きする装備の replaceId が必要 */
  | { type: 'craft'; a: MatId; b: MatId; fineA?: boolean; fineB?: boolean; replaceId?: number }
  /** 追い煮：違う素材2つで鍛錬する */
  | { type: 'mix'; a: MatId; b: MatId; fineA?: boolean; fineB?: boolean; gearId: number }
  | { type: 'chooseRoad'; i: number }
  /** gearId は、古い鍛冶場で打つ装備 */
  | { type: 'chooseEvent'; option: EventOption; gearId?: number }
  /** 装備を捨てる。素材には戻らない */
  | { type: 'discard'; gearId: number }
  /** 装備を隣と入れ替える */
  | { type: 'moveGear'; gearId: number; by: -1 | 1 }
  | { type: 'leaveCamp' };

/** 起きたこと。hp などは、その時点での結果の値 */
export type GameEvent =
  /** weak は、この一振りを下げた気弱 */
  | { type: 'useGear'; gearId: number; k: GearId; d: number; weak?: number }
  | { type: 'hit'; enemyId: number; dmg: number; guarded: number; hp: number; guard: number }
  | { type: 'block'; amount: number; block: number }
  | { type: 'heal'; amount: number; hp: number }
  | { type: 'gearBroke'; gearId: number }
  | { type: 'enemyAttack'; enemyId: number; dmg: number; blocked: number; hp: number; block: number }
  | { type: 'weaken'; enemyId: number; amount: number }
  | { type: 'enemyGuard'; enemyId: number; amount: number }
  | { type: 'enemyCharge'; enemyId: number }
  /** トゲが増えた */
  | { type: 'thornsUp'; amount: number; thorns: number }
  /** トゲが敵に返った */
  | { type: 'thorns'; enemyId: number; dmg: number; hp: number }
  | { type: 'threaten'; enemyId: number; amount: number; weak: number }
  | { type: 'bite'; gearId: number; d: number }
  /** 後半の動きに切り替わった */
  | { type: 'enrage'; enemyId: number }
  | { type: 'revive'; hp: number }
  | { type: 'win'; loot: MatId[]; hp: number; boss: boolean; fine?: MatId[] }
  | { type: 'lose' }
  /** great は上出来（段が2上がる） */
  | { type: 'repaired'; gearId: number; great?: true }
  | { type: 'mixed'; gearId: number; great?: true }
  | { type: 'eventStart'; event: EventId }
  | { type: 'eventDone'; event: EventId; option: EventOption }
  | { type: 'reforged'; gearId: number; k: GearId }
  | { type: 'crafted'; gearId: number; k: GearId; replacedId: number | null }
  | { type: 'discarded'; gearId: number }
  | { type: 'moved'; gearId: number }
  | { type: 'battleStart'; fight: number };
