import type { MatId } from '../types.ts';

export type EnemyMove =
  /** times は続けて攻撃する回数 */
  | { t: 'attack'; v: number; times?: number }
  | { t: 'guard'; v: number }
  | { t: 'charge' }
  /** 狩人をひるませる */
  | { t: 'threaten'; v: number }
  /** 攻撃し、直前に使った装備の耐久を1減らす */
  | { t: 'bite'; v: number };

export interface EnemyDef {
  hp: number;
  moves: readonly EnemyMove[];
  /** 体力が半分になった後の動き */
  half?: readonly EnemyMove[];
  drops: readonly MatId[];
  boss?: true;
}

export type EnemyId = 'slime' | 'wolf' | 'boar' | 'turtle' | 'lizard' | 'dragon';

const atk = (v: number, times?: number): EnemyMove => ({ t: 'attack', v, ...(times ? { times } : {}) });
const bite = (v: number): EnemyMove => ({ t: 'bite', v });
const threaten = (v: number): EnemyMove => ({ t: 'threaten', v });
const guard = (v: number): EnemyMove => ({ t: 'guard', v });
const charge: EnemyMove = { t: 'charge' };

export const ENEMIES: Record<EnemyId, EnemyDef> = {
  slime: { hp: 10, moves: [atk(3), atk(5)], drops: ['core', 'hide'] },
  wolf: { hp: 12, moves: [atk(4), atk(4), atk(7)], drops: ['fang', 'fang'] },
  boar: { hp: 17, moves: [charge, atk(10), threaten(3)], drops: ['hide', 'hide', 'fang'] },
  turtle: { hp: 17, moves: [guard(6), bite(5)], drops: ['hide', 'hide', 'core'] },
  lizard: { hp: 15, moves: [atk(3, 2), charge, atk(9)], drops: ['core', 'core', 'fang'] },
  dragon: {
    hp: 39,
    moves: [atk(6), threaten(3), charge, atk(14), guard(8)],
    half: [atk(4, 3), bite(8), charge, atk(16)],
    drops: ['fang', 'hide', 'core'],
    boss: true,
  },
};
