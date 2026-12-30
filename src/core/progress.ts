import { potMats, relicOf, type RelicResult } from './cauldron.ts';
import { isExtra, STEWS } from './data/extra.ts';
import { RELIC_SLOTS, type RelicId } from './data/relics.ts';
import { STYLE_IDS, STYLE_OFFER, type StyleId } from './data/styles.ts';
import type { Tune } from './data/tune.ts';
import { rnd } from './rng.ts';
import type { Start } from './run.ts';
import { slotsOf, startGear } from './style.ts';
import { MAT_IDS, type Gear, type Mats, type Run, type Stats } from './types.ts';

/** 終わった煮1回分の記録 */
export interface StewRecord {
  win: boolean;
  /** 何戦目で終わったか */
  fight: number;
  turns: number;
  relic: RelicId | null;
}

/** コース：3煮と、その先の追い煮。煮物と装備は、この中だけで持ち越す */
export interface Course {
  stews: StewRecord[];
  owned: RelicId[];
  equipped: RelicId[];
  /** 同じ煮物を作った数。追い煮では、数だけ効果が増える */
  counts: Partial<Record<RelicId, number>>;
  /** 3煮目より後で、自分で終えた */
  ended: boolean;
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
  /** 一度でも手に入れた煮物 */
  codex: RelicId[];
  plays: number;
  wins: number;
  /** 勝った中で、一番先の煮 */
  best: number;
  course: Course;
}

export interface StewResult {
  win: boolean;
  stew: number;
  /** 3煮目以降だった。次は成績の画面へ */
  last: boolean;
  mats: Mats;
  relic: RelicResult | null;
  /** このコースで初めて手に入れた */
  isNew: boolean;
  /** この煮物を、コースで何個持ったか */
  count: number;
  /** 図鑑に初めて載った */
  firstSeen: boolean;
  stats: Stats;
}

export const emptyCourse = (): Course => ({ stews: [], owned: [], equipped: [], counts: {}, ended: false, style: null, offer: [], lost: 0, chest: [] });
export const emptyProgress = (): Progress => ({ codex: [], plays: 0, wins: 0, best: 0, course: emptyCourse() });

/** 自分で終えたか、3煮目以降に負けたら、コースは終わり */
export const courseDone = (c: Course): boolean => c.ended || (c.stews.length >= STEWS && !c.stews[c.stews.length - 1]!.win);
/** 追い煮へ進むか、終えるかを選べる */
export const canExtend = (c: Course): boolean => c.stews.length >= STEWS && !courseDone(c);
/** 次に行う、または今行っているのが何煮目か */
export const stewNo = (c: Course): number => (courseDone(c) ? Math.max(1, c.stews.length) : c.stews.length + 1);

export function endCourse(c: Course): boolean {
  if (!canExtend(c)) return false;
  c.ended = true;
  return true;
}

/** その煮で効く、煮物の重ねの数。重ねが効くのは追い煮だけ */
export const stackOf = (c: Course, id: RelicId, stew: number): number => (isExtra(stew) ? (c.counts[id] ?? 1) : 1);
/** その煮に持っていく煮物 */
export const relicsFor = (c: Course, stew: number): RelicId[] => c.equipped.flatMap((id) => Array<RelicId>(stackOf(c, id, stew)).fill(id));

/** 3煮目以降に負けた煮は、大釜を通らず、煮物を作らない */
export const skipsPot = (stew: number, win: boolean): boolean => stew >= STEWS && !win;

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
  const { counts } = p.course;
  counts[id] = (counts[id] ?? (p.course.owned.includes(id) ? 1 : 0)) + 1;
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

/** 終わった煮の素材を大釜で煮込み、次の煮へ進める。3煮目以降に負けたら、何も作らない */
export function settle(p: Progress, run: Run, chosen?: Mats): StewResult {
  const { course } = p;
  const stew = stewNo(course);
  const last = stew >= STEWS;
  const mats = chosenMats(run, chosen);
  const relic = skipsPot(stew, run.win) ? null : relicOf(mats, run.tune);
  const isNew = !!relic && !course.owned.includes(relic.id);
  const firstSeen = !!relic && !p.codex.includes(relic.id);
  p.plays++;
  if (run.win) {
    p.wins++;
    p.best = Math.max(p.best, stew);
  }
  if (relic) gainRelic(p, relic.id);
  course.stews.push({ win: run.win, fight: run.fight, turns: run.stats.turns, relic: relic?.id ?? null });
  const hero = run.heroes[0]!;
  course.lost = Math.max(0, hero.max - hero.hp);
  course.chest = run.gear.map((g) => ({ ...g }));
  const count = relic ? (course.counts[relic.id] ?? 1) : 0;
  return { win: run.win, stew, last, mats, relic, isNew, count, firstSeen, stats: { ...run.stats } };
}

/** 休んだ後に、まだ減っている体力 */
export const missingAfterRest = (lost: number, tune: Tune): number => lost - Math.floor((lost * tune.stewHeal) / 100);

/** 今、選んで引き継げる装備の数。最初の装備と合わせて、枠は超えない。追い煮へは全部持っていくので0 */
export function carryCount(c: Course, tune: Tune): number {
  const n = tune.carry[c.stews.length - 1] ?? 0;
  return courseDone(c) || c.stews.length >= STEWS ? 0 : Math.max(0, Math.min(n, c.chest.length, slotsOf(tune, c.style) - startGear(c.style).length));
}

/** 選んだ装備。数を超えた分は持っていかない */
export function carried(c: Course, tune: Tune, ids: readonly number[]): Gear[] {
  return c.chest.filter((g) => ids.includes(g.id)).slice(0, carryCount(c, tune));
}

/** 次の煮を始める時に、前の煮から持ってくる物。ids は、引き継ぎで選んだ装備の番号。追い煮へは全部持っていく */
export const startOf = (c: Course, tune: Tune, ids: readonly number[] = []): Start => ({
  style: c.style,
  missing: missingAfterRest(c.lost, tune),
  carried: isExtra(stewNo(c)) ? c.chest : carried(c, tune, ids),
});

/** 煮物を付け外しする。変えられなければ false */
export function toggleRelic(c: Course, id: RelicId): boolean {
  const i = c.equipped.indexOf(id);
  if (i >= 0) c.equipped.splice(i, 1);
  else if (c.owned.includes(id) && c.equipped.length < RELIC_SLOTS) c.equipped.push(id);
  else return false;
  return true;
}
