/** 流儀で変わる値。戦い、小釜、画面の表示は、必ずここを通す */
import { GEAR_SLOTS, START_GEAR, type GearId } from './data/gear.ts';
import type { RelicId } from './data/relics.ts';
import { STYLE_GEAR, type StyleId } from './data/styles.ts';
import type { GearNumbers, Tune } from './data/tune.ts';

export function gearNumbers(tune: Tune, style: StyleId | null, k: GearId): GearNumbers {
  const n = { ...tune.gear[k] };
  if (style === 'guard' && n.block) n.block += tune.style.guardBlock;
  if (style === 'staff' && n.all) n.all += tune.style.staffAll;
  if (style === 'fist' && k === 'fist') n.atk += tune.style.fistAtk;
  return n;
}

export const startGear = (style: StyleId | null): readonly GearId[] => (style ? STYLE_GEAR[style] : START_GEAR);

export const slotsOf = (tune: Tune, style: StyleId | null): number => (style === 'fist' ? tune.style.fistSlots : GEAR_SLOTS);

export const startThorns = (tune: Tune, style: StyleId | null): number => (style === 'guard' ? tune.style.guardThorns : 0);

/** 直す、鍛え直すたびに、流儀で増える最大耐久 */
export const forgeBonus = (tune: Tune, style: StyleId | null): number => (style === 'smith' ? tune.style.smithBonus : 0);

export function maxHp(tune: Tune, style: StyleId | null, relics: readonly RelicId[]): number {
  const relic = relics.includes('hide1') ? 6 : 0;
  const cost = style === 'blood' ? tune.style.bloodHpDown : 0;
  return Math.max(1, tune.heroHp + relic - cost);
}
