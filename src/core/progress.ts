import { potMats, relicOf, type RelicResult } from './cauldron.ts';
import { RELIC_SLOTS, type RelicId } from './data/relics.ts';
import type { Mats, Run, Stats } from './types.ts';

/** 狩りをまたいで残るもの */
export interface Progress {
  owned: RelicId[];
  equipped: RelicId[];
  plays: number;
  wins: number;
}

export interface HuntResult {
  win: boolean;
  mats: Mats;
  relic: RelicResult | null;
  isNew: boolean;
  stats: Stats;
}

export const emptyProgress = (): Progress => ({ owned: [], equipped: [], plays: 0, wins: 0 });

/** 終わった狩りの素材を大釜に入れ、記録に反映する */
export function settle(p: Progress, run: Run): HuntResult {
  const mats = potMats(run);
  const relic = relicOf(mats);
  const isNew = !!relic && !p.owned.includes(relic.id);
  p.plays++;
  if (run.win) p.wins++;
  if (relic && isNew) {
    p.owned.push(relic.id);
    if (p.equipped.length < RELIC_SLOTS) p.equipped.push(relic.id);
  }
  return { win: run.win, mats, relic, isNew, stats: { ...run.stats } };
}

/** レリックを付け外しする。変えられなければ false */
export function toggleRelic(p: Progress, id: RelicId): boolean {
  const i = p.equipped.indexOf(id);
  if (i >= 0) p.equipped.splice(i, 1);
  else if (p.owned.includes(id) && p.equipped.length < RELIC_SLOTS) p.equipped.push(id);
  else return false;
  return true;
}
