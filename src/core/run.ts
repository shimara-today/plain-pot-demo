import { startBattle, useGear } from './battle.ts';
import { capped, craft, discard, drink, gainHp, makeGear, mix, moveGear, overHeal, reforge, repair, stuff, takeJar } from './camp.ts';
import { isExtra, STEWS } from './data/extra.ts';
import { baseOf } from './data/gear.ts';
import { LEVELS, stages } from './data/levels.ts';
import { countOf, relicValue, type RelicId } from './data/relics.ts';
import { WEAK_FOES } from './data/road.ts';
import type { StyleId } from './data/styles.ts';
import { DEFAULT_TUNE, type Tune } from './data/tune.ts';
import { pick } from './rng.ts';
import { backToCamp, chooseEvent, chooseRoad, clearGains } from './road.ts';
import { rollRoads } from './roll.ts';
import { maxHp, slotsOf, startGear, startHp } from './style.ts';
import type { TitleId } from './data/titles.ts';
import { titleHp, titleMats } from './titles.ts';
import type { Action, GameEvent, Gear, Run } from './types.ts';

/** 煮会を始める時の、前の煮会から持ってくる物 */
export interface Start {
  /** 付けている初期煮物 */
  style?: StyleId | null;
  /** 最初の装備を決める初期煮物。外していても変わらない。なければ style */
  starter?: StyleId | null;
  title?: TitleId | null;
  /** 大釜に入れなかった素材で増えた最大体力 */
  bonusHp?: number;
  /** 最初から減っている体力 */
  missing?: number;
  /** 引き継ぐ装備 */
  carried?: readonly Gear[];
}

/** relics は、無限煮会では同じ物が重ねた数だけ並ぶ */
export function newRun(seed: number, relics: readonly RelicId[], tune: Tune = DEFAULT_TUNE, stew = 1, start: Start = {}): Run {
  const style = start.style ?? null;
  const starter = start.starter ?? style;
  const title = start.title ?? null;
  const run: Run = {
    tune: structuredClone(tune),
    stew,
    seed,
    r: seed | 0,
    nextId: 0,
    relics: [...relics],
    style,
    title,
    bonusHp: (start.bonusHp ?? 0) + titleHp(tune, title),
    mats: { fang: 0, hide: 0, core: 0 },
    fine: { fang: {}, hide: {}, core: {} },
    brew: null,
    found: false,
    foundRelics: [],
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
  if (title === 'bare') run.tune.gear.fist.atk += tune.title.bareAtk;
  const max = maxHp(tune, style, relics, run.bonusHp);
  const hp = startHp(max, start.missing ?? 0);
  run.heroes.push({ hp, max, block: 0, thorns: 0, weak: 0 });
  if (isExtra(stew)) gearExtra(run, start.carried ?? [], starter);
  else {
    // ごった煮：最初の装備の耐久が増える。無限煮会では、全部の装備に足す（gearExtra）
    const mix1 = countOf(run.relics, 'mix1');
    for (const k of startGear(starter)) {
      const g = makeGear(run, k, false);
      const { max: d } = capped(run, g.max, g.max + mix1);
      // 合成しても残るように、増えた分として数える
      g.up = d - g.max;
      g.d = g.max = d;
      run.gear.push(g);
    }
    for (const g of start.carried ?? []) if (run.gear.length < slotsOf(tune, style)) run.gear.push({ ...g, id: ++run.nextId });
  }
  const bag = countOf(relics, 'hide2') + titleMats(tune, title);
  run.mats = { fang: bag, hide: bag, core: bag + relicValue('core1', countOf(relics, 'core1')) };

  if (!isExtra(stew)) {
    run.path = stages(tune.fights).map((i) => [...pick(run, LEVELS[i]!)]);
    startBattle(run, run.path[0]!);
    return run;
  }
  // 無限煮会は、戦ごとに行き先を選ぶ。決まっているのは最後のボスだけ
  run.path = Array.from({ length: tune.extra.fights }, () => []);
  run.path[run.path.length - 1] = stew > STEWS + 1 ? ['dragon', pick(run, WEAK_FOES)] : ['dragon'];
  run.phase = 'road';
  rollRoads(run);
  return run;
}

/** 無限煮会は装備を全部持ち越して全回復し（壺の中身は回復しない）、最初の装備の数に足りない分を足す */
function gearExtra(run: Run, carried: readonly Gear[], starter: StyleId | null): void {
  for (const g of carried.slice(0, slotsOf(run.tune, run.style))) run.gear.push({ ...g, id: ++run.nextId, ...(g.inside ? { inside: g.inside.map((x) => ({ ...x, id: ++run.nextId })) } : {}) });
  const want = [...startGear(starter)];
  const least = want.length;
  for (const g of run.gear) {
    const i = want.indexOf(baseOf(g.k));
    if (i >= 0) want.splice(i, 1);
  }
  while (run.gear.length < least && want.length) run.gear.push(makeGear(run, want.shift()!, false));
  const bonus = countOf(run.relics, 'mix1');
  for (const g of run.gear) {
    const { max, over } = capped(run, g.max, g.max + bonus);
    g.up += max - g.max;
    g.d = g.max = max;
    gainHp(run, overHeal(run, over));
  }
}

/** 行動を1つ行い、起きたことを順に返す。できない行動なら何も変えずに null */
export function act(run: Run, action: Action): GameEvent[] | null {
  if (action.type === 'useGear') return useGear(run, action.gearId, action.targetId, action.inside);
  if (action.type === 'chooseRoad') return chooseRoad(run, action.i);
  if (action.type === 'chooseEvent') return chooseEvent(run, action.option, action.gearId);
  if (action.type === 'backToCamp') return backToCamp(run);
  if (run.phase !== 'camp') return null;
  switch (action.type) {
    case 'repair':
      return repair(run, action.mat, action.gearId, action.traits);
    case 'reforge':
      return reforge(run, action.mat, action.gearId, action.traits);
    case 'mix':
      return mix(run, action.a, action.b, action.gearId, action.traitA, action.traitB);
    case 'craft':
      return craft(run, action.a, action.b, action.replaceId, action.traitA, action.traitB);
    case 'drink':
      return drink(run, action.a, action.b, action.traitA, action.traitB);
    case 'stuff':
      return stuff(run, action.jarId, action.gearId);
    case 'takeJar':
      return takeJar(run, action.replaceId);
    case 'discard':
      return discard(run, action.gearId);
    case 'moveGear':
      return moveGear(run, action.gearId, action.by);
    case 'leaveCamp':
      // 無限煮会は、ボス戦でなければ行き先を選ぶ
      if (run.road.length) {
        run.phase = 'road';
        return [];
      }
      clearGains(run);
      run.found = false;
      return startBattle(run, run.path[run.fight]!);
  }
}
