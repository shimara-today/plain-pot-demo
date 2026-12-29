import type { MatId } from '../types.ts';

export type EnemyMove = { t: 'attack'; v: number } | { t: 'guard'; v: number } | { t: 'charge' };

export interface EnemyDef {
  hp: number;
  moves: readonly EnemyMove[];
  drops: readonly MatId[];
  boss?: true;
}

export type EnemyId = 'slime' | 'wolf' | 'boar' | 'turtle' | 'lizard' | 'dragon';

const atk = (v: number): EnemyMove => ({ t: 'attack', v });
const guard = (v: number): EnemyMove => ({ t: 'guard', v });
const charge: EnemyMove = { t: 'charge' };

export const ENEMIES: Record<EnemyId, EnemyDef> = {
  slime: { hp: 10, moves: [atk(3), atk(5)], drops: ['core', 'hide'] },
  wolf: { hp: 12, moves: [atk(4), atk(4), atk(7)], drops: ['fang', 'fang'] },
  boar: { hp: 17, moves: [charge, atk(10), atk(4)], drops: ['hide', 'hide', 'fang'] },
  turtle: { hp: 17, moves: [guard(6), atk(6)], drops: ['hide', 'hide', 'core'] },
  lizard: { hp: 15, moves: [atk(3), charge, atk(9)], drops: ['core', 'core', 'fang'] },
  dragon: { hp: 39, moves: [atk(6), charge, atk(14), guard(8)], drops: ['fang', 'hide', 'core'], boss: true },
};
