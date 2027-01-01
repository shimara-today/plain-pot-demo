/** 無限煮会の、行き先を選ぶことと、小イベント */
import { startBattle } from './battle.ts';
import { gainFine, gainJar } from './camp.ts';
import { isJar } from './data/gear.ts';
import { EVENTS, PEDDLER_COST, type EventOption } from './data/road.ts';
import { pick } from './rng.ts';
import { rollRoads } from './roll.ts';
import { MAT_IDS, TRAIT_IDS, type GameEvent, type Run } from './types.ts';

export function chooseRoad(run: Run, i: number): GameEvent[] | null {
  const road = run.phase === 'road' ? run.road[i] : undefined;
  if (!road) return null;
  // 拾った壺は、行き先を決めるまで、小釜へ戻って持てる
  clearGains(run);
  run.found = false;
  run.road = [];
  if ('foes' in road) {
    run.path[run.fight] = road.foes.map((f) => f.k);
    return startBattle(run, road.foes);
  }
  // 出来事も1戦分として数える
  run.fight++;
  run.battle = null;
  run.phase = 'event';
  run.event = road.event;
  return [{ type: 'eventStart', event: road.event }];
}

/** 行き先を決める前なら、小釜へ戻れる。煮会の最初は、まだ小釜を通っていない */
export const canGoBack = (run: Run): boolean => run.phase === 'road' && run.fight > 0;

export function backToCamp(run: Run): GameEvent[] | null {
  if (!canGoBack(run)) return null;
  run.phase = 'camp';
  return [];
}

/** 直前に手に入れた物の表示を消す */
export function clearGains(run: Run): void {
  run.loot = [];
  run.lootFine = [];
  run.foundRelics = [];
  delete run.gotJar;
}

/** 怪しい鍋で失う体力 */
export const oddPotCost = (run: Run): number => Math.round((run.heroes[0]!.max * run.tune.extra.oddPotHp) / 100);

/** 湧き水で回復する体力 */
export const springAmount = (run: Run): number => {
  const h = run.heroes[0]!;
  return Math.min(Math.round((h.max * run.tune.extra.springHeal) / 100), h.max - h.hp);
};

/** 選べるけれど、何も増えない。今は、体力が満タンの時の湧き水だけ */
export const isIdle = (run: Run, option: EventOption): boolean => option === 'drink' && springAmount(run) === 0;

/** 今、選べるか。体力を払うものは、力尽きない時だけ */
export function canChoose(run: Run, option: EventOption): boolean {
  if (run.phase !== 'event' || !run.event || !EVENTS[run.event].includes(option)) return false;
  const { hp } = run.heroes[0]!;
  switch (option) {
    case 'fang':
    case 'hide':
    case 'core':
      return run.mats[option] >= PEDDLER_COST;
    case 'jar':
      return MAT_IDS.every((k) => run.mats[k] > 0);
    case 'hammer':
      return hp > run.tune.extra.forgeHp && run.gear.some((g) => !isJar(g.k));
    case 'taste':
      return hp > oddPotCost(run);
    default:
      return true;
  }
}

export function chooseEvent(run: Run, option: EventOption, gearId?: number): GameEvent[] | null {
  const gear = run.gear.find((g) => g.id === gearId);
  if (!canChoose(run, option) || (option === 'hammer' && (!gear || isJar(gear.k)))) return null;
  const event = run.event!;
  const hero = run.heroes[0]!;
  clearGains(run);
  switch (option) {
    case 'fang':
    case 'hide':
    case 'core':
      run.mats[option] -= PEDDLER_COST;
      run.lootFine = [{ mat: option, trait: pick(run, TRAIT_IDS) }];
      break;
    case 'jar':
      for (const k of MAT_IDS) run.mats[k]--;
      gainJar(run);
      break;
    case 'drink':
      hero.hp += springAmount(run);
      break;
    case 'gather':
      run.loot = [pick(run, MAT_IDS), pick(run, MAT_IDS)];
      for (const k of run.loot) run.mats[k]++;
      break;
    case 'hammer':
      hero.hp -= run.tune.extra.forgeHp;
      gear!.lv++;
      break;
    case 'taste':
      hero.hp -= oddPotCost(run);
      run.lootFine = Array.from({ length: 2 }, () => ({ mat: pick(run, MAT_IDS), trait: pick(run, TRAIT_IDS) }));
      break;
    case 'pass':
      break;
  }
  for (const { mat, trait } of run.lootFine) gainFine(run, mat, trait);
  run.event = null;
  run.phase = 'camp';
  rollRoads(run);
  return [{ type: 'eventDone', event, option }];
}
