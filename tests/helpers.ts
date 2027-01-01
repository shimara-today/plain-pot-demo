import { startBattle } from '../src/core/battle.ts';
import type { EnemyId } from '../src/core/data/enemies.ts';
import type { GearId } from '../src/core/data/gear.ts';
import type { RelicId } from '../src/core/data/relics.ts';
import { DEFAULT_TUNE, type Tune } from '../src/core/data/tune.ts';
import { act, newRun } from '../src/core/run.ts';
import type { StewRecord } from '../src/core/progress.ts';
import type { GameEvent, Mats, Run } from '../src/core/types.ts';
import type { KeyValue } from '../src/platform/save.ts';

/** 倍率なし、5戦、勝つと体力+6。ルールの計算を確かめやすい値 */
export const PLAIN: Tune = {
  ...DEFAULT_TUNE,
  fights: 5,
  winHeal: 6,
  discardHeal: 0,
  stews: DEFAULT_TUNE.stews.map(() => ({ hp: 1, atk: 1 })),
  // ルールのテストが、調整のたびに壊れないように決めておく
  extra: {
    fights: 5, hpGrow: 100, atkGrow: 100, lvRate: 20, great: 0, shieldGreat: 0, strongHp: 150, strongAtk: 120,
    fineDrop: 0, fineAtk: 3, fineBlock: 3, fineHeal: 2, fineThorns: 1, fineAll: 2, mixThorns: 1, mixAll: 2, mixHeal: 2,
    eventChance: 0, springHeal: 30, forgeHp: 8, oddPotHp: 25,
    brewAtk: 2, brewBlock: 2, brewHeal: 2, brewGrow: 50, jarSize: 3, jarPick: 2, jarDrop: 0, relicDrop: 0,
  },
  style: { guardBlock: 2, guardThorns: 2, bloodHeal: 2, bloodHpDown: 10, staffAll: 2, smithBonus: 1, fistAtk: 4, fistSlots: 5, lastMult: 2 },
};

/** 決まった敵と、決まった行動の位置で始まる戦闘 */
export function battle(foes: [EnemyId, number][], relics: RelicId[] = [], tune: Tune = PLAIN, stew = 1): Run {
  const run = newRun(1, relics, tune, stew);
  run.fight = 0;
  startBattle(run, foes.map(([k]) => k));
  foes.forEach(([, step], i) => (run.battle!.enemies[i]!.step = step));
  return run;
}

export function camp(mats: Partial<Mats>, relics: RelicId[] = [], tune: Tune = PLAIN, stew = 1): Run {
  const run = newRun(1, relics, tune, stew);
  run.phase = 'camp';
  run.road = [];
  run.mats = { fang: 0, hide: 0, core: 0, ...mats };
  return run;
}

export function use(run: Run, k: GearId, targetId = 0): GameEvent[] {
  const gearId = k === 'fist' ? 0 : run.gear.find((g) => g.k === k && g.d > 0)!.id;
  return act(run, { type: 'useGear', gearId, targetId })!;
}

export const give = (run: Run, k: GearId, d = 3): number => {
  const id = ++run.nextId;
  run.gear.push({ id, k, d, max: 3, up: 0, lv: 0 });
  return id;
};

/** n 回続けて勝った煮会の記録 */
export const wonStews = (n: number, relic: RelicId | null = null): StewRecord[] => Array.from({ length: n }, () => ({ win: true, fight: 7, turns: 1, relic }));

/** localStorage の代わり。中身は map で見る */
export function memory(): KeyValue & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) };
}
