import { startBattle, useGear } from './battle.ts';
import { craft, makeGear, repair } from './camp.ts';
import { START_GEAR } from './data/gear.ts';
import { HERO_HP, LEVELS } from './data/levels.ts';
import type { RelicId } from './data/relics.ts';
import { pick } from './rng.ts';
import type { Action, GameEvent, Run } from './types.ts';

export function newRun(seed: number, relics: readonly RelicId[]): Run {
  const run: Run = {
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
  const hp = HERO_HP + (relics.includes('hide1') ? 6 : 0);
  run.heroes.push({ hp, max: hp, block: 0 });
  for (const k of START_GEAR) run.gear.push(makeGear(run, k, false));
  if (relics.includes('hide2')) run.mats = { fang: 1, hide: 1, core: 1 };
  if (relics.includes('core1')) run.mats.core += 2;
  run.path = LEVELS.map((l) => [...pick(run, l)]);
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
    case 'leaveCamp':
      run.loot = [];
      return startBattle(run, run.path[run.fight]!);
  }
}
