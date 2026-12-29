import type { EnemyId } from './enemies.ts';

/** 5戦の並び。各段から1つを抽選する */
export const LEVELS: readonly (readonly (readonly EnemyId[])[])[] = [
  [['slime'], ['wolf']],
  [['slime', 'slime'], ['boar'], ['lizard']],
  [['wolf', 'slime'], ['turtle'], ['boar']],
  [['wolf', 'wolf'], ['lizard', 'slime'], ['turtle', 'slime']],
  [['dragon']],
];

export const HERO_HP = 44;
export const WIN_HEAL = 6;
/** このターン数を超えると、敵の攻撃が1ターンごとに1ずつ上がる */
export const RAGE_AFTER = 10;
