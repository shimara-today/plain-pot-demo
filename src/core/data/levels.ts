import type { EnemyId } from './enemies.ts';

/** 敵の段。それぞれから1つを抽選する */
export const LEVELS: readonly (readonly (readonly EnemyId[])[])[] = [
  [['slime'], ['wolf']],
  [['slime', 'slime'], ['boar'], ['lizard']],
  [['wolf', 'slime'], ['turtle'], ['boar']],
  [['wolf', 'wolf'], ['lizard', 'slime'], ['turtle', 'slime']],
  [['dragon']],
];

/** 戦闘数に合わせた段の並び。最初と最後は決まっていて、間に2〜4段目を均等に並べる */
export function stages(fights: number): number[] {
  const mid = fights - 2;
  return [0, ...Array.from({ length: mid }, (_, i) => 1 + Math.floor((i * 3) / mid)), LEVELS.length - 1];
}
