import { FINE_PLUS, isExtra, mixOf } from './data/extra.ts';
import { GEAR_MATS, recipeOf, REFORGE, type ForgedGearId, type GearId } from './data/gear.ts';
import { countOf } from './data/relics.ts';
import type { Tune } from './data/tune.ts';
import { rnd } from './rng.ts';
import { forgeBonus, slotsOf } from './style.ts';
import type { GameEvent, Gear, MatId, PlusKey, Run } from './types.ts';

/** 新しい装備の耐久 */
export function newDurability(run: Run, k: GearId, crafted: boolean): number {
  const d = run.tune.gear[k].d;
  const core2 = countOf(run.relics, 'core2');
  if (crafted) return core2 ? Math.max(d, 4 + core2) : d;
  // 追い煮のごった煮は、煮の最初に全部の装備へ足す（run.ts）
  return isExtra(run.stew) ? d : d + countOf(run.relics, 'mix1');
}

export function makeGear(run: Run, k: GearId, crafted: boolean): Gear {
  const max = newDurability(run, k, crafted);
  return { id: ++run.nextId, k, d: max, max, up: 0, lv: 0 };
}

/** 鍛錬と合成に使う素材の数 */
export const repairCost = (run: Run): number => (run.relics.includes('core3') ? 1 : run.tune.repairCost);

/** 鍛錬で増える最大耐久。心臓の丸煮を重ねると増える */
export const repairBonus = (run: Run): number =>
  run.tune.repairBonus + forgeBonus(run.tune, run.style) + Math.max(0, countOf(run.relics, 'core3') - 1);

/** 普通と上質を合わせた、素材の数 */
export const haveMat = (run: Run, mat: MatId): number => run.mats[mat] + run.fine[mat];

/** n個のうち fine個を上質にして払えるか */
const canPay = (run: Run, mat: MatId, n: number, fine: number): boolean =>
  fine >= 0 && fine <= n && run.fine[mat] >= fine && run.mats[mat] >= n - fine;

function pay(run: Run, mat: MatId, n: number, fine: number): void {
  run.fine[mat] -= fine;
  run.mats[mat] -= n - fine;
}

/** 上質な素材1つ分の補正 */
export const finePlus = (tune: Tune, mat: MatId): [key: PlusKey, v: number] => [
  FINE_PLUS[mat],
  mat === 'fang' ? tune.extra.fineAtk : mat === 'hide' ? tune.extra.fineBlock : tune.extra.fineHeal,
];

/** 混ぜ鍛錬の補正 */
export function mixPlus(tune: Tune, a: MatId, b: MatId): [key: PlusKey, v: number] | null {
  const key = mixOf(a, b);
  return key && [key, key === 'thorns' ? tune.extra.mixThorns : key === 'all' ? tune.extra.mixAll : tune.extra.mixHeal];
}

function addPlus(gear: Gear, [key, v]: [PlusKey, number], times = 1): void {
  if (times && v) gear.plus = { ...gear.plus, [key]: (gear.plus?.[key] ?? 0) + v * times };
}

export function canRepair(run: Run, mat: MatId, gear: Gear): boolean {
  return haveMat(run, mat) >= repairCost(run) && GEAR_MATS[gear.k].includes(mat) && gear.d < gear.max;
}

/** 鍛錬した後の装備。上出来は含まない。画面の見本と自動プレイも使う */
export function afterRepair(run: Run, gear: Gear, mat: MatId, fine = 0): Gear {
  const bonus = repairBonus(run);
  const next = { ...gear, max: gear.max + bonus, d: gear.max + bonus, up: gear.up + bonus, lv: gear.lv + 1 };
  addPlus(next, finePlus(run.tune, mat), fine);
  return next;
}

/** 追い煮の鍛錬は、まれに段が2上がる。普通の盾は上がりやすい */
function great(run: Run, gear: Gear): boolean {
  if (!isExtra(run.stew)) return false;
  const chance = gear.k === 'shield' ? run.tune.extra.shieldGreat : run.tune.extra.great;
  return rnd(run) * 100 < chance;
}

/** 鍛錬した後の装備に置き換え、上出来なら段をもう1つ上げる */
function temper(run: Run, gear: Gear, next: Gear): { great?: true } {
  const lucky = great(run, gear);
  Object.assign(gear, next);
  if (lucky) gear.lv++;
  run.stats.repair++;
  return lucky ? { great: true } : {};
}

export function repair(run: Run, mat: MatId, gearId: number, fine = 0): GameEvent[] | null {
  const g = run.gear.find((x) => x.id === gearId);
  const n = repairCost(run);
  if (!g || !canRepair(run, mat, g) || !canPay(run, mat, n, fine)) return null;
  pay(run, mat, n, fine);
  return [{ type: 'repaired', gearId, ...temper(run, g, afterRepair(run, g, mat, fine)) }];
}

/** 追い煮では、違う素材2つでどの装備も鍛錬できる */
export function canMix(run: Run, a: MatId, b: MatId, gear: Gear): boolean {
  return isExtra(run.stew) && a !== b && haveMat(run, a) > 0 && haveMat(run, b) > 0 && gear.d < gear.max;
}

export function afterMix(run: Run, gear: Gear, a: MatId, b: MatId, fineA = false, fineB = false): Gear {
  const next = afterRepair(run, gear, a);
  addPlus(next, mixPlus(run.tune, a, b)!);
  addPlus(next, finePlus(run.tune, a), Number(fineA));
  addPlus(next, finePlus(run.tune, b), Number(fineB));
  return next;
}

export function mix(run: Run, a: MatId, b: MatId, gearId: number, fineA = false, fineB = false): GameEvent[] | null {
  const g = run.gear.find((x) => x.id === gearId);
  if (!g || !canMix(run, a, b, g) || !canPay(run, a, 1, Number(fineA)) || !canPay(run, b, 1, Number(fineB))) return null;
  const next = afterMix(run, g, a, b, fineA, fineB);
  pay(run, a, 1, Number(fineA));
  pay(run, b, 1, Number(fineB));
  return [{ type: 'mixed', gearId, ...temper(run, g, next) }];
}

/** この素材で合成するとできる装備。できなければ null */
export function reforgeOf(run: Run, mat: MatId, gear: Gear): ForgedGearId | null {
  return (haveMat(run, mat) >= repairCost(run) && REFORGE[gear.k]?.[mat]) || null;
}

/** 合成した後の装備。耐久は全回復し、鍛錬で増やした分と段は残る */
export function afterReforge(run: Run, gear: Gear, k: GearId, mat: MatId, fine = 0): Gear {
  const up = gear.up + forgeBonus(run.tune, run.style);
  const max = newDurability(run, k, true) + up;
  const next = { ...gear, k, up, max, d: max, lv: gear.lv + 1 };
  addPlus(next, finePlus(run.tune, mat), fine);
  return next;
}

export function reforge(run: Run, mat: MatId, gearId: number, fine = 0): GameEvent[] | null {
  const g = run.gear.find((x) => x.id === gearId);
  const k = g && reforgeOf(run, mat, g);
  const n = repairCost(run);
  if (!g || !k || !canPay(run, mat, n, fine)) return null;
  const next = afterReforge(run, g, k, mat, fine);
  pay(run, mat, n, fine);
  Object.assign(g, next);
  run.stats.reforge++;
  return [{ type: 'reforged', gearId, k }];
}

export const gearFull = (run: Run): boolean => run.gear.length >= slotsOf(run.tune, run.style);

/** 装備を手放すと、残りの耐久+1だけ回復する */
export const releaseHeal = (run: Run, gear: Gear): number => {
  const h = run.heroes[0]!;
  return run.tune.discardHeal ? Math.min(gear.d + 1, h.max - h.hp) : 0;
};

function release(run: Run, gear: Gear, out: GameEvent[]): void {
  const v = releaseHeal(run, gear);
  if (!v) return;
  const h = run.heroes[0]!;
  h.hp += v;
  out.push({ type: 'heal', amount: v, hp: h.hp });
}

/** 素材2つから作る装備。番号はまだない */
export function crafted(run: Run, k: GearId, a: MatId, b: MatId, fineA = false, fineB = false): Gear {
  const max = newDurability(run, k, true);
  const g: Gear = { id: 0, k, d: max, max, up: 0, lv: 0 };
  addPlus(g, finePlus(run.tune, a), Number(fineA));
  addPlus(g, finePlus(run.tune, b), Number(fineB));
  return g;
}

export function craft(run: Run, a: MatId, b: MatId, replaceId?: number, fineA = false, fineB = false): GameEvent[] | null {
  const k = recipeOf(a, b);
  if (!k || !canPay(run, a, 1, Number(fineA)) || !canPay(run, b, 1, Number(fineB))) return null;
  const slot = gearFull(run) ? run.gear.findIndex((g) => g.id === replaceId) : run.gear.length;
  if (slot < 0) return null;
  const g = crafted(run, k, a, b, fineA, fineB);
  g.id = ++run.nextId;
  pay(run, a, 1, Number(fineA));
  pay(run, b, 1, Number(fineB));
  const old = run.gear[slot];
  run.gear[slot] = g;
  run.stats.craft++;
  const out: GameEvent[] = [{ type: 'crafted', gearId: g.id, k, replacedId: old?.id ?? null }];
  if (old) release(run, old, out);
  return out;
}

export function discard(run: Run, gearId: number): GameEvent[] | null {
  const i = run.gear.findIndex((g) => g.id === gearId);
  if (i < 0) return null;
  const out: GameEvent[] = [{ type: 'discarded', gearId }];
  release(run, run.gear[i]!, out);
  run.gear.splice(i, 1);
  return out;
}

export function moveGear(run: Run, gearId: number, by: -1 | 1): GameEvent[] | null {
  const i = run.gear.findIndex((g) => g.id === gearId);
  const other = run.gear[i + by];
  if (i < 0 || !other) return null;
  run.gear[i + by] = run.gear[i]!;
  run.gear[i] = other;
  return [{ type: 'moved', gearId }];
}
