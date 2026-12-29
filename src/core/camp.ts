import { GEAR_MATS, recipeOf, REFORGE, type ForgedGearId, type GearId } from './data/gear.ts';
import { forgeBonus, slotsOf } from './style.ts';
import type { GameEvent, Gear, MatId, Run } from './types.ts';

/** 新しい装備の耐久 */
export function newDurability(run: Run, k: GearId, crafted: boolean): number {
  const d = run.tune.gear[k].d;
  if (crafted && run.relics.includes('core2')) return Math.max(d, 5);
  if (!crafted && run.relics.includes('mix1')) return d + 1;
  return d;
}

export function makeGear(run: Run, k: GearId, crafted: boolean): Gear {
  const max = newDurability(run, k, crafted);
  return { id: ++run.nextId, k, d: max, max, up: 0 };
}

/** 直すのと鍛え直すのに使う素材の数 */
export const repairCost = (run: Run): number => (run.relics.includes('core3') ? 1 : run.tune.repairCost);

export function canRepair(run: Run, mat: MatId, gear: Gear): boolean {
  return run.mats[mat] >= repairCost(run) && GEAR_MATS[gear.k].includes(mat) && gear.d < gear.max;
}

export function repair(run: Run, mat: MatId, gearId: number): GameEvent[] | null {
  const g = run.gear.find((x) => x.id === gearId);
  if (!g || !canRepair(run, mat, g)) return null;
  run.mats[mat] -= repairCost(run);
  const bonus = run.tune.repairBonus + forgeBonus(run.tune, run.style);
  g.max += bonus;
  g.up += bonus;
  g.d = g.max;
  run.stats.repair++;
  return [{ type: 'repaired', gearId }];
}

/** この素材で鍛え直すとできる装備。できなければ null */
export function reforgeOf(run: Run, mat: MatId, gear: Gear): ForgedGearId | null {
  return (run.mats[mat] >= repairCost(run) && REFORGE[gear.k]?.[mat]) || null;
}

/** 耐久は全回復し、直して増やした分は残る */
export function reforged(run: Run, k: GearId, gear: Gear): { max: number; up: number } {
  const up = gear.up + forgeBonus(run.tune, run.style);
  return { up, max: newDurability(run, k, true) + up };
}

export function reforge(run: Run, mat: MatId, gearId: number): GameEvent[] | null {
  const g = run.gear.find((x) => x.id === gearId);
  const k = g && reforgeOf(run, mat, g);
  if (!g || !k) return null;
  run.mats[mat] -= repairCost(run);
  const { max, up } = reforged(run, k, g);
  Object.assign(g, { k, max, up, d: max });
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

export function craft(run: Run, a: MatId, b: MatId, replaceId?: number): GameEvent[] | null {
  const k = recipeOf(a, b);
  if (!k || !run.mats[a] || !run.mats[b]) return null;
  const slot = gearFull(run) ? run.gear.findIndex((g) => g.id === replaceId) : run.gear.length;
  if (slot < 0) return null;
  run.mats[a]--;
  run.mats[b]--;
  const g = makeGear(run, k, true);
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
