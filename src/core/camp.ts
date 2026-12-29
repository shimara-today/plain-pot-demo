import { GEAR_MATS, GEAR_SLOTS, recipeOf, type GearId } from './data/gear.ts';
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
  return { id: ++run.nextId, k, d: max, max };
}

export const repairCost = (run: Run): number => (run.relics.includes('core3') ? 1 : run.tune.repairCost);

export function canRepair(run: Run, mat: MatId, gear: Gear): boolean {
  return run.mats[mat] >= repairCost(run) && GEAR_MATS[gear.k].includes(mat) && gear.d < gear.max;
}

export function repair(run: Run, mat: MatId, gearId: number): GameEvent[] | null {
  const g = run.gear.find((x) => x.id === gearId);
  if (!g || !canRepair(run, mat, g)) return null;
  run.mats[mat] -= repairCost(run);
  g.max += run.tune.repairBonus;
  g.d = g.max;
  run.stats.repair++;
  return [{ type: 'repaired', gearId }];
}

export const gearFull = (run: Run): boolean => run.gear.length >= GEAR_SLOTS;

export function craft(run: Run, a: MatId, b: MatId, replaceId?: number): GameEvent[] | null {
  const k = recipeOf(a, b);
  if (!k || !run.mats[a] || !run.mats[b]) return null;
  const slot = gearFull(run) ? run.gear.findIndex((g) => g.id === replaceId) : run.gear.length;
  if (slot < 0) return null;
  run.mats[a]--;
  run.mats[b]--;
  const g = makeGear(run, k, true);
  const replacedId = run.gear[slot]?.id ?? null;
  run.gear[slot] = g;
  run.stats.craft++;
  return [{ type: 'crafted', gearId: g.id, k, replacedId }];
}

export function discard(run: Run, gearId: number): GameEvent[] | null {
  const i = run.gear.findIndex((g) => g.id === gearId);
  if (i < 0) return null;
  run.gear.splice(i, 1);
  return [{ type: 'discarded', gearId }];
}

export function moveGear(run: Run, gearId: number, by: -1 | 1): GameEvent[] | null {
  const i = run.gear.findIndex((g) => g.id === gearId);
  const other = run.gear[i + by];
  if (i < 0 || !other) return null;
  run.gear[i + by] = run.gear[i]!;
  run.gear[i] = other;
  return [{ type: 'moved', gearId }];
}
