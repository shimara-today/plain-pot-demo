import { potMats, relicOf, type RelicResult } from './cauldron.ts';
import { RELIC_SLOTS, type RelicId } from './data/relics.ts';
import type { Mats, Run, Stats } from './types.ts';

/** 1コースの煮の数 */
export const STEWS = 3;

/** 終わった煮1回分の記録 */
export interface StewRecord {
  win: boolean;
  /** 何戦目で終わったか */
  fight: number;
  turns: number;
  relic: RelicId | null;
}

/** コース：3煮のまとまり。レリックは、この中だけで使える */
export interface Course {
  stews: StewRecord[];
  owned: RelicId[];
  equipped: RelicId[];
}

/** コースをまたいで残るもの */
export interface Progress {
  /** 一度でも手に入れたレリック */
  codex: RelicId[];
  plays: number;
  wins: number;
  course: Course;
}

export interface StewResult {
  win: boolean;
  stew: number;
  /** コースの最後の煮だった */
  last: boolean;
  mats: Mats;
  relic: RelicResult | null;
  /** このコースで初めて手に入れた */
  isNew: boolean;
  /** 図鑑に初めて載った */
  firstSeen: boolean;
  stats: Stats;
}

export const emptyCourse = (): Course => ({ stews: [], owned: [], equipped: [] });
export const emptyProgress = (): Progress => ({ codex: [], plays: 0, wins: 0, course: emptyCourse() });

export const courseDone = (s: Course): boolean => s.stews.length >= STEWS;
/** 次に行う、または今行っているのが何煮目か */
export const stewNo = (s: Course): number => Math.min(s.stews.length + 1, STEWS);

export function gainRelic(p: Progress, id: RelicId): void {
  if (!p.codex.includes(id)) p.codex.push(id);
  if (p.course.owned.includes(id)) return;
  p.course.owned.push(id);
  if (p.course.equipped.length < RELIC_SLOTS) p.course.equipped.push(id);
}

/** 終わった煮の素材を大釜に入れ、次の煮へ進める。最後の煮に負けたら、何も作らない */
export function settle(p: Progress, run: Run): StewResult {
  const { course } = p;
  const stew = stewNo(course);
  const last = stew >= STEWS;
  const mats = potMats(run);
  const relic = last && !run.win ? null : relicOf(mats, run.tune);
  const isNew = !!relic && !course.owned.includes(relic.id);
  const firstSeen = !!relic && !p.codex.includes(relic.id);
  p.plays++;
  if (run.win) p.wins++;
  if (relic) gainRelic(p, relic.id);
  course.stews.push({ win: run.win, fight: run.fight, turns: run.stats.turns, relic: relic?.id ?? null });
  return { win: run.win, stew, last, mats, relic, isNew, firstSeen, stats: { ...run.stats } };
}

/** レリックを付け外しする。変えられなければ false */
export function toggleRelic(s: Course, id: RelicId): boolean {
  const i = s.equipped.indexOf(id);
  if (i >= 0) s.equipped.splice(i, 1);
  else if (s.owned.includes(id) && s.equipped.length < RELIC_SLOTS) s.equipped.push(id);
  else return false;
  return true;
}
