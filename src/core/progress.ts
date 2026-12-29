import { potMats, relicOf, type RelicResult } from './cauldron.ts';
import { RELIC_SLOTS, type RelicId } from './data/relics.ts';
import type { Mats, Run, Stats } from './types.ts';

/** 1煮で狩る回数 */
export const LAPS = 3;

/** 終わった狩り1回分の記録 */
export interface HuntRecord {
  win: boolean;
  /** 何戦目で終わったか */
  fight: number;
  turns: number;
  relic: RelicId | null;
}

/** 煮：3回の狩りのまとまり。レリックは、この中だけで使える */
export interface Stew {
  hunts: HuntRecord[];
  owned: RelicId[];
  equipped: RelicId[];
}

/** 煮をまたいで残るもの */
export interface Progress {
  /** 一度でも手に入れたレリック */
  codex: RelicId[];
  plays: number;
  wins: number;
  stew: Stew;
}

export interface HuntResult {
  win: boolean;
  lap: number;
  /** 煮の最後の狩りだった */
  last: boolean;
  mats: Mats;
  relic: RelicResult | null;
  /** この煮で初めて手に入れた */
  isNew: boolean;
  /** 図鑑に初めて載った */
  firstSeen: boolean;
  stats: Stats;
}

export const emptyStew = (): Stew => ({ hunts: [], owned: [], equipped: [] });
export const emptyProgress = (): Progress => ({ codex: [], plays: 0, wins: 0, stew: emptyStew() });

export const stewDone = (s: Stew): boolean => s.hunts.length >= LAPS;
/** 次に行う、または今行っている狩りが何周目か */
export const lapOf = (s: Stew): number => Math.min(s.hunts.length + 1, LAPS);

export function gainRelic(p: Progress, id: RelicId): void {
  if (!p.codex.includes(id)) p.codex.push(id);
  if (p.stew.owned.includes(id)) return;
  p.stew.owned.push(id);
  if (p.stew.equipped.length < RELIC_SLOTS) p.stew.equipped.push(id);
}

/** 終わった狩りの素材を大釜に入れ、次の周へ進める。最後の周に負けたら、何も作らない */
export function settle(p: Progress, run: Run): HuntResult {
  const { stew } = p;
  const lap = lapOf(stew);
  const last = lap >= LAPS;
  const mats = potMats(run);
  const relic = last && !run.win ? null : relicOf(mats, run.tune);
  const isNew = !!relic && !stew.owned.includes(relic.id);
  const firstSeen = !!relic && !p.codex.includes(relic.id);
  p.plays++;
  if (run.win) p.wins++;
  if (relic) gainRelic(p, relic.id);
  stew.hunts.push({ win: run.win, fight: run.fight, turns: run.stats.turns, relic: relic?.id ?? null });
  return { win: run.win, lap, last, mats, relic, isNew, firstSeen, stats: { ...run.stats } };
}

/** レリックを付け外しする。変えられなければ false */
export function toggleRelic(s: Stew, id: RelicId): boolean {
  const i = s.equipped.indexOf(id);
  if (i >= 0) s.equipped.splice(i, 1);
  else if (s.owned.includes(id) && s.equipped.length < RELIC_SLOTS) s.equipped.push(id);
  else return false;
  return true;
}
