import { potMats, relicOf, type RelicResult } from './cauldron.ts';
import { RELIC_SLOTS, type RelicId } from './data/relics.ts';
import { STYLE_IDS, STYLE_OFFER, type StyleId } from './data/styles.ts';
import type { Tune } from './data/tune.ts';
import { rnd } from './rng.ts';
import { slotsOf, startGear } from './style.ts';
import { MAT_IDS, type Gear, type Mats, type Run, type Stats } from './types.ts';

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

/** コース：3煮のまとまり。レリックと装備は、この中だけで持ち越す */
export interface Course {
  stews: StewRecord[];
  owned: RelicId[];
  equipped: RelicId[];
  style: StyleId | null;
  /** 流儀の候補。選び直せないように、出した時に残す */
  offer: StyleId[];
  /** 直前の煮の終わりに、減っていた体力 */
  lost: number;
  /** 直前の煮の終わりの装備。ここから引き継ぐ物を選ぶ */
  chest: Gear[];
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

export const emptyCourse = (): Course => ({ stews: [], owned: [], equipped: [], style: null, offer: [], lost: 0, chest: [] });
export const emptyProgress = (): Progress => ({ codex: [], plays: 0, wins: 0, course: emptyCourse() });

export const courseDone = (c: Course): boolean => c.stews.length >= STEWS;
/** 次に行う、または今行っているのが何煮目か */
export const stewNo = (c: Course): number => Math.min(c.stews.length + 1, STEWS);

/** 流儀の候補を出す。同じシードなら同じ */
export function offerStyles(seed: number): StyleId[] {
  const rng = { r: seed | 0 };
  const left = [...STYLE_IDS];
  return Array.from({ length: STYLE_OFFER }, () => left.splice(Math.floor(rnd(rng) * left.length), 1)[0]!);
}

export function chooseStyle(c: Course, style: StyleId): boolean {
  if (c.style || !c.offer.includes(style)) return false;
  c.style = style;
  return true;
}

export function gainRelic(p: Progress, id: RelicId): void {
  if (!p.codex.includes(id)) p.codex.push(id);
  if (p.course.owned.includes(id)) return;
  p.course.owned.push(id);
  if (p.course.equipped.length < RELIC_SLOTS) p.course.equipped.push(id);
}

/** 大釜に入れる素材。選ばなければ全部。持っている数より多くは入らない */
export function chosenMats(run: Run, chosen?: Mats): Mats {
  const m = potMats(run);
  if (chosen) for (const k of MAT_IDS) m[k] = Math.max(0, Math.min(m[k], Math.floor(chosen[k])));
  return m;
}

/** 終わった煮の素材を大釜で煮込み、次の煮へ進める。最後の煮に負けたら、何も作らない */
export function settle(p: Progress, run: Run, chosen?: Mats): StewResult {
  const { course } = p;
  const stew = stewNo(course);
  const last = stew >= STEWS;
  const mats = chosenMats(run, chosen);
  const relic = last && !run.win ? null : relicOf(mats, run.tune);
  const isNew = !!relic && !course.owned.includes(relic.id);
  const firstSeen = !!relic && !p.codex.includes(relic.id);
  p.plays++;
  if (run.win) p.wins++;
  if (relic) gainRelic(p, relic.id);
  course.stews.push({ win: run.win, fight: run.fight, turns: run.stats.turns, relic: relic?.id ?? null });
  const hero = run.heroes[0]!;
  course.lost = Math.max(0, hero.max - hero.hp);
  course.chest = run.gear.map((g) => ({ ...g }));
  return { win: run.win, stew, last, mats, relic, isNew, firstSeen, stats: { ...run.stats } };
}

/** 休んだ後に、まだ減っている体力 */
export const missingAfterRest = (lost: number, tune: Tune): number => lost - Math.floor((lost * tune.stewHeal) / 100);

/** 今、引き継げる装備の数。最初の装備と合わせて、枠は超えない */
export function carryCount(c: Course, tune: Tune): number {
  const n = tune.carry[c.stews.length - 1] ?? 0;
  return courseDone(c) ? 0 : Math.max(0, Math.min(n, c.chest.length, slotsOf(tune, c.style) - startGear(c.style).length));
}

/** 選んだ装備。数を超えた分は持っていかない */
export function carried(c: Course, tune: Tune, ids: readonly number[]): Gear[] {
  return c.chest.filter((g) => ids.includes(g.id)).slice(0, carryCount(c, tune));
}

/** レリックを付け外しする。変えられなければ false */
export function toggleRelic(c: Course, id: RelicId): boolean {
  const i = c.equipped.indexOf(id);
  if (i >= 0) c.equipped.splice(i, 1);
  else if (c.owned.includes(id) && c.equipped.length < RELIC_SLOTS) c.equipped.push(id);
  else return false;
  return true;
}
