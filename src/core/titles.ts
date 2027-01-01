/** 称号の条件と効果 */
import { DEEP_STEW, type TitleId } from './data/titles.ts';
import type { Tune } from './data/tune.ts';
import type { Action, GameEvent, Run } from './types.ts';

/** この行動で条件を満たした称号 */
export function titlesFor(run: Run, a: Action, events: readonly GameEvent[]): TitleId[] {
  const out: TitleId[] = [];
  const isDragon = (id: number) => run.battle!.enemies.some((e) => e.id === id && e.k === 'dragon');
  if (a.type === 'useGear' && !a.gearId && events.some((e) => e.type === 'hit' && !e.hp && isDragon(e.enemyId))) out.push('bare');
  if (!events.some((e) => e.type === 'win' && e.boss)) return out;
  const { broke, repair, craft, reforge } = run.stats;
  if (!run.battle?.hurt) out.push('unhurt');
  if (!broke) out.push('keeper');
  if (!(repair + craft + reforge)) out.push('plain');
  if (run.stew >= DEEP_STEW) out.push('deep');
  return out;
}

/** 称号で増える最大体力 */
export const titleHp = ({ title }: Tune, id: TitleId | null): number => (id === 'keeper' ? title.keeperHp : id === 'deep' ? title.deepHp : 0);
/** 戦の始めの守り */
export const titleBlock = ({ title }: Tune, id: TitleId | null): number => (id === 'unhurt' ? title.unhurtBlock : 0);
/** 煮会の最初に持つ、素材ごとの数 */
export const titleMats = ({ title }: Tune, id: TitleId | null): number => (id === 'plain' ? title.plainMats : 0);
