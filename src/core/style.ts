/** 初期煮物で変わる値。戦い、小釜、画面の表示は、必ずここを通す */
import { isExtra, STEWS } from './data/extra.ts';
import { GEAR_SLOTS, START_GEAR, type GearId } from './data/gear.ts';
import { countOf, relicValue, type RelicId } from './data/relics.ts';
import { STYLE_GEAR, type StyleId } from './data/styles.ts';
import type { GearNumbers, Tune } from './data/tune.ts';
import { PLUS_KEYS, type Gear } from './types.ts';

export function gearNumbers(tune: Tune, style: StyleId | null, k: GearId): GearNumbers {
  const n = { ...tune.gear[k] };
  if (style === 'guard' && n.block) n.block += tune.style.guardBlock;
  if (style === 'staff' && n.all) n.all += tune.style.staffAll;
  if (style === 'fist' && k === 'fist') n.atk += tune.style.fistAtk;
  return n;
}

/** 効いている段。素手は、無限煮会が1つ進むごとに1段 */
export const lvOf = (stew: number, gear: Pick<Gear, 'lv'> | null): number => (!isExtra(stew) ? 0 : gear ? gear.lv : stew - STEWS);

/** 段と補正を足した、実際の効果。戦い、画面、自動プレイは必ずここを通す。gear が null なら素手 */
export function statsOf(tune: Tune, style: StyleId | null, stew: number, gear: Pick<Gear, 'k' | 'lv' | 'plus'> | null): GearNumbers {
  const n = gearNumbers(tune, style, gear?.k ?? 'fist');
  const rate = 100 + lvOf(stew, gear) * tune.extra.lvRate;
  for (const key of PLUS_KEYS) {
    n[key] = Math.round((n[key] * rate) / 100) + (gear?.plus?.[key] ?? 0);
  }
  return n;
}

export const startGear = (style: StyleId | null): readonly GearId[] => (style ? STYLE_GEAR[style] : START_GEAR);

export const slotsOf = (tune: Tune, style: StyleId | null): number => (style === 'fist' ? tune.style.fistSlots : GEAR_SLOTS);

export const startThorns = (tune: Tune, style: StyleId | null): number => (style === 'guard' ? tune.style.guardThorns : 0);

/** 装備の最大耐久の上限 */
export const maxDurability = (tune: Tune, style: StyleId | null): number => (style === 'smith' ? tune.smithMaxD : tune.maxD);

/** 鍛錬、合成のたびに、初期煮物で増える最大耐久 */
export const forgeBonus = (tune: Tune, style: StyleId | null): number => (style === 'smith' ? tune.style.smithBonus : 0);

/** bonus は、大釜に入れなかった素材と称号で増えた分 */
export function maxHp(tune: Tune, style: StyleId | null, relics: readonly RelicId[], bonus = 0): number {
  const relic = relicValue('hide1', countOf(relics, 'hide1'));
  const cost = style === 'blood' ? tune.style.bloodHpDown : 0;
  return Math.max(1, tune.heroHp + relic + bonus - cost);
}

/** 煮会を始める時の体力 */
export const startHp = (max: number, missing: number): number => Math.max(1, max - missing);
