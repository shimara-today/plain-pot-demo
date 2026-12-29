import { startBattle, useGear } from './battle.ts';
import { craft, discard, makeGear, moveGear, repair } from './camp.ts';
import { START_GEAR } from './data/gear.ts';
import { LEVELS, stages } from './data/levels.ts';
import type { RelicId } from './data/relics.ts';
import { DEFAULT_TUNE, type Tune } from './data/tune.ts';
import { pick } from './rng.ts';
import type { Action, GameEvent, Run } from './types.ts';

export function newRun(seed: number, relics: readonly RelicId[], tune: Tune = DEFAULT_TUNE, stew = 1): Run {
  const run: Run = {
    tune: structuredClone(tune),
    stew,
    seed,
    r: seed | 0,
    nextId: 0,
    relics: [...relics],
    mats: { fang: 0, hide: 0, core: 0 },
    gear: [],
    heroes: [],
    path: [],
    fight: 0,
    phase: 'battle',
    win: false,
    battle: null,
    loot: [],
    revived: false,
    stats: { repair: 0, craft: 0, turns: 0, broke: 0, uses: 0 },
  };
  const hp = tune.heroHp + (relics.includes('hide1') ? 6 : 0);
  run.heroes.push({ hp, max: hp, block: 0 });
  for (const k of START_GEAR) run.gear.push(makeGear(run, k, false));
  if (relics.includes('hide2')) run.mats = { fang: 1, hide: 1, core: 1 };
  if (relics.includes('core1')) run.mats.core += 2;
  run.path = stages(tune.fights).map((i) => [...pick(run, LEVELS[i]!)]);
  startBattle(run, run.path[0]!);
  return run;
}

/** 行動を1つ行い、起きたことを順に返す。できない行動なら何も変えずに null */
export function act(run: Run, action: Action): GameEvent[] | null {
  if (action.type === 'useGear') return useGear(run, action.gearId, action.targetId);
  if (run.phase !== 'camp') return null;
  switch (action.type) {
    case 'repair':
      return repair(run, action.mat, action.gearId);
    case 'craft':
      return craft(run, action.a, action.b, action.replaceId);
    case 'discard':
      return discard(run, action.gearId);
    case 'moveGear':
      return moveGear(run, action.gearId, action.by);
    case 'leaveCamp':
      run.loot = [];
      return startBattle(run, run.path[run.fight]!);
  }
}
