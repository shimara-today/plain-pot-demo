import { startBattle, useGear } from './battle.ts';
import { craft, discard, makeGear, moveGear, reforge, repair } from './camp.ts';
import { LEVELS, stages } from './data/levels.ts';
import type { RelicId } from './data/relics.ts';
import type { StyleId } from './data/styles.ts';
import { DEFAULT_TUNE, type Tune } from './data/tune.ts';
import { pick } from './rng.ts';
import { maxHp, slotsOf, startGear } from './style.ts';
import type { Action, GameEvent, Gear, Run } from './types.ts';

/** 煮を始める時の、前の煮から持ってくる物 */
export interface Start {
  style?: StyleId | null;
  /** 最初から減っている体力 */
  missing?: number;
  /** 引き継ぐ装備 */
  carried?: readonly Gear[];
}

export function newRun(seed: number, relics: readonly RelicId[], tune: Tune = DEFAULT_TUNE, stew = 1, start: Start = {}): Run {
  const style = start.style ?? null;
  const run: Run = {
    tune: structuredClone(tune),
    stew,
    seed,
    r: seed | 0,
    nextId: 0,
    relics: [...relics],
    style,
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
    stats: { repair: 0, craft: 0, reforge: 0, turns: 0, broke: 0, uses: 0 },
  };
  const max = maxHp(tune, style, relics);
  const hp = Math.max(1, max - (start.missing ?? 0));
  run.heroes.push({ hp, max, block: 0, thorns: 0, weak: 0 });
  for (const k of startGear(style)) run.gear.push(makeGear(run, k, false));
  for (const g of start.carried ?? []) if (run.gear.length < slotsOf(tune, style)) run.gear.push({ ...g, id: ++run.nextId });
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
    case 'reforge':
      return reforge(run, action.mat, action.gearId);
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
