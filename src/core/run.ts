import { startBattle, useGear } from './battle.ts';
import { craft, discard, makeGear, mix, moveGear, reforge, repair } from './camp.ts';
import { isExtra, STEWS } from './data/extra.ts';
import { baseOf } from './data/gear.ts';
import { LEVELS, stages } from './data/levels.ts';
import { countOf, relicValue, type RelicId } from './data/relics.ts';
import { WEAK_FOES } from './data/road.ts';
import type { StyleId } from './data/styles.ts';
import { DEFAULT_TUNE, type Tune } from './data/tune.ts';
import { pick } from './rng.ts';
import { chooseEvent, chooseRoad } from './road.ts';
import { rollRoads } from './roll.ts';
import { maxHp, slotsOf, startGear, startHp } from './style.ts';
import type { Action, GameEvent, Gear, Run } from './types.ts';

/** 煮を始める時の、前の煮から持ってくる物 */
export interface Start {
  style?: StyleId | null;
  /** 最初から減っている体力 */
  missing?: number;
  /** 引き継ぐ装備 */
  carried?: readonly Gear[];
}

/** relics は、追い煮では同じ物が重ねた数だけ並ぶ */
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
    fine: { fang: 0, hide: 0, core: 0 },
    gear: [],
    heroes: [],
    path: [],
    road: [],
    event: null,
    fight: 0,
    phase: 'battle',
    win: false,
    battle: null,
    loot: [],
    lootFine: [],
    revived: 0,
    stats: { repair: 0, craft: 0, reforge: 0, turns: 0, broke: 0, uses: 0 },
  };
  const max = maxHp(tune, style, relics);
  const hp = startHp(max, start.missing ?? 0);
  run.heroes.push({ hp, max, block: 0, thorns: 0, weak: 0 });
  if (isExtra(stew)) gearExtra(run, start.carried ?? []);
  else {
    // ごった煮：最初の装備の耐久が増える。追い煮では、全部の装備に足す（gearExtra）
    const mix1 = countOf(run.relics, 'mix1');
    for (const k of startGear(style)) {
      const g = makeGear(run, k, false);
      g.d = g.max = g.max + mix1;
      // 合成しても残るように、増えた分として数える
      g.up = mix1;
      run.gear.push(g);
    }
    for (const g of start.carried ?? []) if (run.gear.length < slotsOf(tune, style)) run.gear.push({ ...g, id: ++run.nextId });
  }
  const bag = countOf(relics, 'hide2');
  run.mats = { fang: bag, hide: bag, core: bag + relicValue('core1', countOf(relics, 'core1')) };

  if (!isExtra(stew)) {
    run.path = stages(tune.fights).map((i) => [...pick(run, LEVELS[i]!)]);
    startBattle(run, run.path[0]!);
    return run;
  }
  // 追い煮は、戦ごとに行き先を選ぶ。決まっているのは最後のボスだけ
  run.path = Array.from({ length: tune.extra.fights }, () => []);
  run.path[run.path.length - 1] = stew > STEWS + 1 ? ['dragon', pick(run, WEAK_FOES)] : ['dragon'];
  run.phase = 'road';
  rollRoads(run);
  return run;
}

/** 追い煮は装備を全部持ち越して全回復し、最初の装備の数に足りない分を足す */
function gearExtra(run: Run, carried: readonly Gear[]): void {
  for (const g of carried.slice(0, slotsOf(run.tune, run.style))) run.gear.push({ ...g, id: ++run.nextId });
  const want = [...startGear(run.style)];
  const least = want.length;
  for (const g of run.gear) {
    const i = want.indexOf(baseOf(g.k));
    if (i >= 0) want.splice(i, 1);
  }
  while (run.gear.length < least && want.length) run.gear.push(makeGear(run, want.shift()!, false));
  const bonus = countOf(run.relics, 'mix1');
  for (const g of run.gear) {
    g.max += bonus;
    g.up += bonus;
    g.d = g.max;
  }
}

/** 行動を1つ行い、起きたことを順に返す。できない行動なら何も変えずに null */
export function act(run: Run, action: Action): GameEvent[] | null {
  if (action.type === 'useGear') return useGear(run, action.gearId, action.targetId);
  if (action.type === 'chooseRoad') return chooseRoad(run, action.i);
  if (action.type === 'chooseEvent') return chooseEvent(run, action.option, action.gearId);
  if (run.phase !== 'camp') return null;
  switch (action.type) {
    case 'repair':
      return repair(run, action.mat, action.gearId, action.fine);
    case 'reforge':
      return reforge(run, action.mat, action.gearId, action.fine);
    case 'mix':
      return mix(run, action.a, action.b, action.gearId, action.fineA, action.fineB);
    case 'craft':
      return craft(run, action.a, action.b, action.replaceId, action.fineA, action.fineB);
    case 'discard':
      return discard(run, action.gearId);
    case 'moveGear':
      return moveGear(run, action.gearId, action.by);
    case 'leaveCamp':
      run.loot = [];
      run.lootFine = [];
      // 追い煮は、ボス戦でなければ行き先を選ぶ
      if (run.road.length) {
        run.phase = 'road';
        return [];
      }
      return startBattle(run, run.path[run.fight]!);
  }
}
