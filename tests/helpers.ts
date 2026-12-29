import { startBattle } from '../src/core/battle.ts';
import type { EnemyId } from '../src/core/data/enemies.ts';
import type { GearId } from '../src/core/data/gear.ts';
import type { RelicId } from '../src/core/data/relics.ts';
import { act, newRun } from '../src/core/run.ts';
import type { GameEvent, Mats, Run } from '../src/core/types.ts';

/** 決まった敵と、決まった行動の位置で始まる戦闘 */
export function battle(foes: [EnemyId, number][], relics: RelicId[] = []): Run {
  const run = newRun(1, relics);
  run.fight = 0;
  startBattle(run, foes.map(([k]) => k));
  foes.forEach(([, step], i) => (run.battle!.enemies[i]!.step = step));
  return run;
}

export function camp(mats: Partial<Mats>, relics: RelicId[] = []): Run {
  const run = newRun(1, relics);
  run.phase = 'camp';
  run.mats = { fang: 0, hide: 0, core: 0, ...mats };
  return run;
}

export function use(run: Run, k: GearId, targetId = 0): GameEvent[] {
  const gearId = k === 'fist' ? 0 : run.gear.find((g) => g.k === k && g.d > 0)!.id;
  return act(run, { type: 'useGear', gearId, targetId })!;
}

export const give = (run: Run, k: GearId, d = 3): number => {
  const id = ++run.nextId;
  run.gear.push({ id, k, d, max: 3 });
  return id;
};
