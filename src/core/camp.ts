import { BASE_DURABILITY, GEAR, recipeOf, type GearId } from './data/gear.ts';
import type { GameEvent, Gear, MatId, Run } from './types.ts';

export function makeGear(run: Run, k: GearId, crafted: boolean): Gear {
  let max = BASE_DURABILITY;
  if (crafted && run.relics.includes('core2')) max = 5;
  if (!crafted && run.relics.includes('mix1')) max += 1;
  return { id: ++run.nextId, k, d: max, max };
}

export const repairCost = (run: Run): number => (run.relics.includes('core3') ? 1 : 2);

export function canRepair(run: Run, mat: MatId, gear: Gear): boolean {
  return run.mats[mat] >= repairCost(run) && GEAR[gear.k].mats.includes(mat) && gear.d < gear.max;
}

export function repair(run: Run, mat: MatId, gearId: number): GameEvent[] | null {
  const g = run.gear.find((x) => x.id === gearId);
  if (!g || !canRepair(run, mat, g)) return null;
  run.mats[mat] -= repairCost(run);
  g.d = g.max;
  run.stats.repair++;
  return [{ type: 'repaired', gearId }];
}

export function craft(run: Run, a: MatId, b: MatId): GameEvent[] | null {
  const k = recipeOf(a, b);
  if (!k || !run.mats[a] || !run.mats[b]) return null;
  run.mats[a]--;
  run.mats[b]--;
  const g = makeGear(run, k, true);
  run.gear.push(g);
  run.stats.craft++;
  return [{ type: 'crafted', gearId: g.id, k }];
}
