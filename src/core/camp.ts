import { fineCount } from './cauldron.ts';
import { isExtra, mixOf, STEWS, TRAIT_PLUS } from './data/extra.ts';
import { GEAR_MATS, isJar, KEEP_JAR_FROM, recipeOf, REFORGE, type ForgedGearId, type GearId } from './data/gear.ts';
import { countOf, relicValue } from './data/relics.ts';
import type { Tune } from './data/tune.ts';
import { rnd } from './rng.ts';
import { forgeBonus, maxDurability, slotsOf } from './style.ts';
import type { GameEvent, Gear, MatId, Plus, PlusKey, Run, TraitId } from './types.ts';

/** 新しい装備の耐久 */
export function newDurability(run: Run, k: GearId, crafted: boolean): number {
  const d = run.tune.gear[k].d;
  const core2 = countOf(run.relics, 'core2');
  // カスタムゲームで、元の耐久を上限より大きくした時は、元の耐久のまま
  return crafted && core2 ? capped(run, d, Math.max(d, relicValue('core2', core2))).max : d;
}

/** 最大耐久を want にしたい時の、実際の値と、上限からあふれた分。すでに上限を超えている装備は、減らさない */
export function capped(run: Run, now: number, want: number): { max: number; over: number } {
  const max = Math.min(want, Math.max(now, maxDurability(run.tune, run.style)));
  return { max, over: want - max };
}

/** 体力を回復する。0なら何も起きない */
export function gainHp(run: Run, amount: number): GameEvent[] {
  if (!amount) return [];
  const h = run.heroes[0]!;
  h.hp += amount;
  return [{ type: 'heal', amount, hp: h.hp }];
}
/** あふれた耐久の分の回復 */
export const overHeal = (run: Run, over: number): number => {
  const h = run.heroes[0]!;
  return Math.min(over * run.tune.overHeal, h.max - h.hp);
};

export function makeGear(run: Run, k: GearId, crafted: boolean): Gear {
  const max = newDurability(run, k, crafted);
  return { id: ++run.nextId, k, d: max, max, up: 0, lv: 0, ...(isJar(k) ? { inside: [] } : {}) };
}

/** 鍛錬と合成に必要な素材の数 */
export const repairCost = (run: Run): number => (run.relics.includes('core3') ? 1 : run.tune.repairCost);

type Traits = readonly (TraitId | undefined)[];

/** 小釜に入る素材の数 */
export const PICK_MAX = 2;

/** 鍛錬と合成で減る素材の数。1つで済む時も、変わり種を2つ入れれば2つとも使う。to は合成してできる物。壺には補正が付かないので増えない */
const matsFor = (run: Run, gear: Gear, traits: Traits, to: GearId = gear.k): number =>
  isJar(to) ? repairCost(run) : Math.max(repairCost(run), Math.min(PICK_MAX, traits.length));

/** 鍛錬で増える最大耐久。心臓の丸煮を重ねると増える */
export const repairBonus = (run: Run): number =>
  run.tune.repairBonus + forgeBonus(run.tune, run.style) + relicValue('core3', countOf(run.relics, 'core3'));

/** 普通の物と変わり種を合わせた、素材の数 */
export const haveMat = (run: Run, mat: MatId): number => run.mats[mat] + fineCount(run.fine, mat);

/** n個のうち traits の分を変わり種にして払えるか */
function canPay(run: Pick<Run, 'mats' | 'fine'>, mat: MatId, n: number, traits: Traits): boolean {
  const used = traits.filter((x) => x !== undefined);
  return used.length <= n && run.mats[mat] >= n - used.length && used.every((t) => (run.fine[mat][t] ?? 0) >= used.filter((x) => x === t).length);
}

export function pay(run: Pick<Run, 'mats' | 'fine'>, mat: MatId, n: number, traits: Traits): void {
  for (const t of traits) {
    if (!t) continue;
    n--;
    const left = run.fine[mat][t]! - 1;
    if (left) run.fine[mat][t] = left;
    else delete run.fine[mat][t];
  }
  run.mats[mat] -= n;
}

/** 払う前と後を比べて、減った素材の性質を、減った数だけ返す。ふつうの素材は undefined */
export function spentTraits(before: Pick<Run, 'mats' | 'fine'>, after: Pick<Run, 'mats' | 'fine'>, mat: MatId, traits: Traits): Traits {
  const left = (r: Pick<Run, 'mats' | 'fine'>) => r.mats[mat] + fineCount(r.fine, mat);
  return Array.from({ length: left(before) - left(after) }, (_, i) => traits[i]);
}

/** 2つの素材を1つずつ。同じ素材なら合わせて2つ払う */
const canPayPair = (run: Run, a: MatId, b: MatId, ta?: TraitId, tb?: TraitId): boolean =>
  a === b ? canPay(run, a, 2, [ta, tb]) : canPay(run, a, 1, [ta]) && canPay(run, b, 1, [tb]);
function payPair(run: Run, a: MatId, b: MatId, ta?: TraitId, tb?: TraitId): void {
  pay(run, a, 1, [ta]);
  pay(run, b, 1, [tb]);
}

export function gainFine(run: Run, mat: MatId, trait: TraitId): void {
  run.fine[mat][trait] = (run.fine[mat][trait] ?? 0) + 1;
}

/** 変わり種1つ分の補正 */
export function traitPlus({ extra }: Tune, trait: TraitId): [key: PlusKey, v: number] {
  const key = TRAIT_PLUS[trait];
  return [key, { atk: extra.fineAtk, block: extra.fineBlock, heal: extra.fineHeal, thorns: extra.fineThorns, all: extra.fineAll }[key]];
}

/** 強化鍛錬の補正 */
export function mixPlus(tune: Tune, a: MatId, b: MatId): [key: PlusKey, v: number] | null {
  const key = mixOf(a, b);
  return key && [key, key === 'thorns' ? tune.extra.mixThorns : key === 'all' ? tune.extra.mixAll : tune.extra.mixHeal];
}

const plusOf = (plus: Plus | undefined, [key, v]: [PlusKey, number]): Plus => ({ ...plus, [key]: (plus?.[key] ?? 0) + v });

function addPlus(gear: Gear, add: [PlusKey, number]): void {
  if (add[1]) gear.plus = plusOf(gear.plus, add);
}

function addTraits(run: Run, gear: Gear, traits: Traits): void {
  for (const t of traits) if (t) addPlus(gear, traitPlus(run.tune, t));
}

export function canRepair(run: Run, mat: MatId, gear: Gear): boolean {
  return haveMat(run, mat) >= repairCost(run) && GEAR_MATS[gear.k].includes(mat) && gear.d < gear.max;
}

/** 鍛錬した後の装備。上出来は含まない。画面の見本と自動プレイも使う */
export function afterRepair(run: Run, gear: Gear, traits: Traits = []): Gear {
  const { max } = capped(run, gear.max, gear.max + repairBonus(run));
  const next = { ...gear, max, d: max, up: gear.up + max - gear.max };
  // 壺には、段も補正も付かない
  if (isJar(gear.k)) return next;
  next.lv++;
  addTraits(run, next, traits);
  return next;
}

/** 鍛錬で、上限からあふれる耐久の分の回復 */
export const repairHeal = (run: Run, gear: Gear): number => overHeal(run, capped(run, gear.max, gear.max + repairBonus(run)).over);

/** 無限煮会の鍛錬は、まれに段が2上がる。普通の盾は上がりやすい */
function great(run: Run, gear: Gear): boolean {
  if (!isExtra(run.stew) || isJar(gear.k)) return false;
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

export function repair(run: Run, mat: MatId, gearId: number, traits: Traits = []): GameEvent[] | null {
  const g = run.gear.find((x) => x.id === gearId);
  if (!g || !canRepair(run, mat, g)) return null;
  const n = matsFor(run, g, traits);
  if (!canPay(run, mat, n, traits)) return null;
  pay(run, mat, n, traits);
  const heal = repairHeal(run, g);
  return [{ type: 'repaired', gearId, ...temper(run, g, afterRepair(run, g, traits)) }, ...gainHp(run, heal)];
}

/** 無限煮会では、違う素材2つでどの装備も鍛錬できる */
export function canMix(run: Run, a: MatId, b: MatId, gear: Gear): boolean {
  return isExtra(run.stew) && a !== b && haveMat(run, a) > 0 && haveMat(run, b) > 0 && gear.d < gear.max && !isJar(gear.k);
}

export function afterMix(run: Run, gear: Gear, a: MatId, b: MatId, traits: Traits = []): Gear {
  const next = afterRepair(run, gear, traits);
  addPlus(next, mixPlus(run.tune, a, b)!);
  return next;
}

export function mix(run: Run, a: MatId, b: MatId, gearId: number, traitA?: TraitId, traitB?: TraitId): GameEvent[] | null {
  const g = run.gear.find((x) => x.id === gearId);
  if (!g || !canMix(run, a, b, g) || !canPayPair(run, a, b, traitA, traitB)) return null;
  const next = afterMix(run, g, a, b, [traitA, traitB]);
  payPair(run, a, b, traitA, traitB);
  const heal = repairHeal(run, g);
  return [{ type: 'mixed', gearId, ...temper(run, g, next) }, ...gainHp(run, heal)];
}

/** この素材で合成するとできる装備。できなければ null */
export function reforgeOf(run: Run, mat: MatId, gear: Gear): ForgedGearId | 'keepJar' | null {
  if (haveMat(run, mat) < repairCost(run)) return null;
  // 保存の壺は、無限煮会で1つだけ持てる
  if (gear.k === KEEP_JAR_FROM.gear && mat === KEEP_JAR_FROM.mat) return isExtra(run.stew) && !run.gear.some((g) => g.k === 'keepJar') ? 'keepJar' : null;
  return REFORGE[gear.k]?.[mat] ?? null;
}

const reforgeMax = (run: Run, gear: Gear, k: GearId) => capped(run, gear.max, newDurability(run, k, true) + gear.up + forgeBonus(run.tune, run.style));
/** 合成で、上限からあふれる耐久の分の回復 */
export const reforgeHeal = (run: Run, gear: Gear, k: GearId): number => overHeal(run, reforgeMax(run, gear, k).over);

/** 合成した後の装備。耐久は全回復し、鍛錬で増やした分と段は残る */
export function afterReforge(run: Run, gear: Gear, k: GearId, traits: Traits = []): Gear {
  const { max } = reforgeMax(run, gear, k);
  const up = Math.max(0, max - newDurability(run, k, true));
  if (isJar(k)) return { id: gear.id, k, up, max, d: max, lv: 0, inside: [] };
  const next = { ...gear, k, up, max, d: max, lv: gear.lv + 1 };
  addTraits(run, next, traits);
  return next;
}

export function reforge(run: Run, mat: MatId, gearId: number, traits: Traits = []): GameEvent[] | null {
  const g = run.gear.find((x) => x.id === gearId);
  const k = g && reforgeOf(run, mat, g);
  if (!g || !k) return null;
  const n = matsFor(run, g, traits, k);
  if (!canPay(run, mat, n, traits)) return null;
  const next = afterReforge(run, g, k, traits);
  const out: GameEvent[] = [{ type: 'reforged', gearId, k }, ...gainHp(run, reforgeHeal(run, g, k))];
  pay(run, mat, n, traits);
  // 壺になると、補正はなくなる
  delete g.plus;
  Object.assign(g, next);
  run.stats.reforge++;
  return out;
}

export const gearFull = (run: Run): boolean => run.gear.length >= slotsOf(run.tune, run.style);

/** 装備を手放すと、残りの耐久+1だけ回復する */
export const releaseHeal = (run: Run, gear: Gear): number => {
  const h = run.heroes[0]!;
  return run.tune.discardHeal ? Math.min(gear.d + 1, h.max - h.hp) : 0;
};

const release = (run: Run, gear: Gear): GameEvent[] => gainHp(run, releaseHeal(run, gear));

/** 素材2つから作る装備。番号はまだない */
export function crafted(run: Run, k: GearId, traits: Traits = []): Gear {
  const max = newDurability(run, k, true);
  const g: Gear = { id: 0, k, d: max, max, up: 0, lv: 0 };
  addTraits(run, g, traits);
  return g;
}

export function craft(run: Run, a: MatId, b: MatId, replaceId?: number, traitA?: TraitId, traitB?: TraitId): GameEvent[] | null {
  const k = recipeOf(a, b);
  if (!k || !canPayPair(run, a, b, traitA, traitB)) return null;
  const slot = gearFull(run) ? run.gear.findIndex((g) => g.id === replaceId) : run.gear.length;
  if (slot < 0) return null;
  const g = crafted(run, k, [traitA, traitB]);
  g.id = ++run.nextId;
  payPair(run, a, b, traitA, traitB);
  const old = run.gear[slot];
  run.gear[slot] = g;
  run.stats.craft++;
  const out: GameEvent[] = [{ type: 'crafted', gearId: g.id, k, replacedId: old?.id ?? null }];
  if (old) out.push(...release(run, old));
  return out;
}

export function discard(run: Run, gearId: number): GameEvent[] | null {
  const i = run.gear.findIndex((g) => g.id === gearId);
  if (i < 0) return null;
  const out: GameEvent[] = [{ type: 'discarded', gearId }];
  out.push(...release(run, run.gear[i]!));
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

/** 煮汁の効果。素材ごとの効果に、変わり種の性質を足す。無限煮会が進むほど大きくなる */
export function brewPlus({ tune, stew }: Pick<Run, 'tune' | 'stew'>, a: MatId, b: MatId, traits: Traits = []): Plus {
  const { brewAtk, brewBlock, brewHeal, brewGrow } = tune.extra;
  const base: Record<MatId, [PlusKey, number]> = { fang: ['atk', brewAtk], hide: ['block', brewBlock], core: ['heal', brewHeal] };
  let plus: Plus = {};
  for (const add of [base[a], base[b], ...traits.flatMap((t) => (t ? [traitPlus(tune, t)] : []))]) plus = plusOf(plus, add);
  const rate = 100 + brewGrow * Math.max(0, stew - STEWS - 1);
  return Object.fromEntries(Object.entries(plus).map(([k, v]) => [k, Math.round((v * rate) / 100)]));
}

/** 煮汁は、無限煮会で1戦に1杯まで */
export const canDrink = (run: Run): boolean => isExtra(run.stew) && !run.brew;

export function drink(run: Run, a: MatId, b: MatId, traitA?: TraitId, traitB?: TraitId): GameEvent[] | null {
  if (!canDrink(run) || !canPayPair(run, a, b, traitA, traitB)) return null;
  payPair(run, a, b, traitA, traitB);
  run.brew = brewPlus(run, a, b, [traitA, traitB]);
  return [{ type: 'drunk', plus: run.brew }];
}

/** 壺に入れられる装備か。壺に壺は入らず、壊れた装備も入れられない */
export const canStuff = (run: Run, jar: Gear, gear: Gear): boolean =>
  !!jar.inside && jar.inside.length < run.tune.extra.jarSize && !isJar(gear.k) && gear.d > 0;

export function stuff(run: Run, jarId: number, gearId: number): GameEvent[] | null {
  const jar = run.gear.find((g) => g.id === jarId);
  const gear = run.gear.find((g) => g.id === gearId);
  if (!jar || !gear || !canStuff(run, jar, gear)) return null;
  run.gear.splice(run.gear.indexOf(gear), 1);
  jar.inside!.push(gear);
  return [{ type: 'stuffed', jarId, k: gear.k }];
}

/** 不思議な壺を手に入れる。枠がいっぱいなら、小釜で入れ替えるかを選ぶ */
export function gainJar(run: Run): void {
  if (gearFull(run)) run.found = true;
  else {
    run.gear.push(makeGear(run, 'oddJar', false));
    run.gotJar = true;
  }
}

export function takeJar(run: Run, replaceId?: number): GameEvent[] | null {
  const i = run.gear.findIndex((g) => g.id === replaceId);
  if (!run.found || (replaceId !== undefined && i < 0)) return null;
  run.found = false;
  if (i < 0) return [];
  const old = run.gear[i]!;
  const jar = (run.gear[i] = makeGear(run, 'oddJar', false));
  const out: GameEvent[] = [{ type: 'jarTaken', gearId: jar.id }];
  out.push(...release(run, old));
  return out;
}
