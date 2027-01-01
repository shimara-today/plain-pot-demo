import { potMats, relicOf, type RelicResult } from './cauldron.ts';
import { isExtra, STEWS } from './data/extra.ts';
import { relicSlots, type RelicId } from './data/relics.ts';
import { STYLE_IDS, STYLE_OFFER, type StyleId } from './data/styles.ts';
import { readTune, type Tune } from './data/tune.ts';
import { rnd } from './rng.ts';
import type { Start } from './run.ts';
import { maxHp, slotsOf, startGear } from './style.ts';
import { MAT_IDS, type Gear, type Mats, type Run, type Stats } from './types.ts';
import { act } from './run.ts';
import type { Action, GameEvent } from './types.ts';

/** 終わった煮1回分の記録 */
export interface StewRecord {
  win: boolean;
  /** 何戦目で終わったか */
  fight: number;
  turns: number;
  relic: RelicId | null;
}

/** コース：3つの煮会と、その先の無限煮会。煮物と装備は、この中だけで持ち越す */
export interface Course {
  stews: StewRecord[];
  owned: RelicId[];
  equipped: RelicId[];
  /** 同じ煮物を作った数。無限煮会では、数だけ効果が増える */
  counts: Partial<Record<RelicId, number>>;
  /** 煮会3より後で、自分で終えた */
  ended: boolean;
  style: StyleId | null;
  /** 流儀の候補。選び直せないように、出した時に残す */
  offer: StyleId[];
  /** 直前の煮会の終わりに、減っていた体力 */
  lost: number;
  /** 直前の煮会の終わりの装備。ここから引き継ぐ物を選ぶ */
  chest: Gear[];
  /** カスタムゲームの、初期値から変えた数値。ふつうのコースなら null */
  custom: Partial<Tune> | null;
}

/** カスタムゲームの数値。ふつうのコースなら null */
export const customTune = (c: Course): Tune | null => c.custom && readTune(c.custom);

/** コースをまたいで残るもの */
export interface Progress {
  /** 一度でも手に入れた煮物 */
  codex: RelicId[];
  plays: number;
  wins: number;
  /** 勝った中で、一番先の煮会 */
  best: number;
  course: Course;
}

export interface StewResult {
  win: boolean;
  stew: number;
  /** 煮会3以降だった。次は成績の画面へ */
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

export const emptyCourse = (): Course => ({ stews: [], owned: [], equipped: [], counts: {}, ended: false, style: null, offer: [], lost: 0, chest: [], custom: null });
export const emptyProgress = (): Progress => ({ codex: [], plays: 0, wins: 0, best: 0, course: emptyCourse() });

/** 自分で終えたか、煮会3以降に負けたら、コースは終わり */
export const courseDone = (c: Course): boolean => c.ended || (c.stews.length >= STEWS && !c.stews[c.stews.length - 1]!.win);
/** 無限煮会へ進むか、終えるかを選べる */
export const canExtend = (c: Course): boolean => c.stews.length >= STEWS && !courseDone(c);
/** 次に行う、または今行っているのが何つ目の煮会か */
export const stewNo = (c: Course): number => (courseDone(c) ? Math.max(1, c.stews.length) : c.stews.length + 1);

export function endCourse(c: Course): boolean {
  if (!canExtend(c)) return false;
  c.ended = true;
  return true;
}

/** その煮会で効く、煮物の重ねの数。重ねが効くのは無限煮会だけ */
export const stackOf = (c: Course, id: RelicId, stew: number): number => (isExtra(stew) ? (c.counts[id] ?? 1) : 1);
/** その煮会に持っていく煮物 */
export const relicsFor = (c: Course, stew: number): RelicId[] => c.equipped.flatMap((id) => Array<RelicId>(stackOf(c, id, stew)).fill(id));

/** 煮会3以降に負けた煮は、大釜を通らず、煮物を作らない */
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

/** 煮物を手に入れる。stew は、次に付ける煮会の番号。カスタムゲームでは図鑑に残さない */
export function gainRelic(p: Progress, id: RelicId, stew = stewNo(p.course)): void {
  if (!p.course.custom && !p.codex.includes(id)) p.codex.push(id);
  const { counts } = p.course;
  counts[id] = (counts[id] ?? (p.course.owned.includes(id) ? 1 : 0)) + 1;
  if (p.course.owned.includes(id)) return;
  p.course.owned.push(id);
  if (p.course.equipped.length < relicSlots(stew)) p.course.equipped.push(id);
}

/** 大釜に入れる素材。選ばなければ全部。持っている数より多くは入らない */
export function chosenMats(run: Run, chosen?: Mats): Mats {
  const m = potMats(run);
  if (chosen) for (const k of MAT_IDS) m[k] = Math.max(0, Math.min(m[k], Math.floor(chosen[k])));
  return m;
}

/** 終わった煮の素材を大釜で煮込み、次の煮会へ進める。煮会3以降に負けたら、何も作らない */
export function settle(p: Progress, run: Run, chosen?: Mats): StewResult {
  const { course } = p;
  const stew = stewNo(course);
  const last = stew >= STEWS;
  const mats = chosenMats(run, chosen);
  const relic = skipsPot(stew, run.win) ? null : relicOf(mats, run.tune);
  const isNew = !!relic && !course.owned.includes(relic.id);
  const firstSeen = !!relic && !course.custom && !p.codex.includes(relic.id);
  if (!course.custom) p.plays++;
  if (run.win && !course.custom) {
    p.wins++;
    p.best = Math.max(p.best, stew);
  }
  if (relic) gainRelic(p, relic.id, stew + 1);
  course.stews.push({ win: run.win, fight: run.fight, turns: run.stats.turns, relic: relic?.id ?? null });
  const hero = run.heroes[0]!;
  course.lost = Math.max(0, hero.max - hero.hp);
  course.chest = run.gear.map((g) => ({ ...g }));
  const count = relic ? (course.counts[relic.id] ?? 1) : 0;
  return { win: run.win, stew, last, mats, relic, isNew, count, firstSeen, stats: { ...run.stats } };
}

/** 休んだ後に、まだ減っている体力 */
export const missingAfterRest = (lost: number, tune: Tune): number => lost - Math.floor((lost * tune.stewHeal) / 100);

/** 今、選んで引き継げる装備の数。最初の装備と合わせて、枠は超えない。無限煮会へは全部持っていくので0 */
export function carryCount(c: Course, tune: Tune): number {
  const n = tune.carry[c.stews.length - 1] ?? 0;
  return courseDone(c) || c.stews.length >= STEWS ? 0 : Math.max(0, Math.min(n, c.chest.length, slotsOf(tune, c.style) - startGear(c.style).length));
}

/** 選んだ装備。数を超えた分は持っていかない */
export function carried(c: Course, tune: Tune, ids: readonly number[]): Gear[] {
  return c.chest.filter((g) => ids.includes(g.id)).slice(0, carryCount(c, tune));
}

/** 次の煮会を始める時に、前の煮会から持ってくる物。ids は、引き継ぎで選んだ装備の番号。無限煮会へは全部持っていく */
export const startOf = (c: Course, tune: Tune, ids: readonly number[] = []): Start => ({
  style: c.style,
  missing: missingAfterRest(c.lost, tune),
  carried: isExtra(stewNo(c)) ? c.chest : carried(c, tune, ids),
});

/** 煮物を外せるか、空いた枠に付けられるか */
export const canToggleRelic = (c: Course, id: RelicId, stew = stewNo(c)): boolean =>
  c.equipped.includes(id) || (c.owned.includes(id) && c.equipped.length < relicSlots(stew));

/** 煮物を付け外しする。変えられなければ false */
export function toggleRelic(c: Course, id: RelicId, stew = stewNo(c)): boolean {
  if (!canToggleRelic(c, id, stew)) return false;
  const i = c.equipped.indexOf(id);
  if (i >= 0) c.equipped.splice(i, 1);
  else c.equipped.push(id);
  return true;
}

/** 無限煮会の小釜と行き先の画面では、付け替えた煮物がすぐ効く */
export const canSwapRelics = (run: Run): boolean => isExtra(run.stew) && (run.phase === 'camp' || run.phase === 'road');

/** 付けている煮物を、途中の煮会に反映する。最大体力は変わるが、増えた分は回復しない */
export function syncRelics(c: Course, run: Run): void {
  run.relics = relicsFor(c, run.stew);
  const h = run.heroes[0]!;
  h.max = maxHp(run.tune, run.style, run.relics);
  h.hp = Math.min(h.hp, h.max);
}

/** 行動して、戦で拾った煮物を受け取る。画面と自動プレイはこれを使う */
export function play(p: Progress, run: Run, a: Action): GameEvent[] | null {
  const events = act(run, a);
  if (events?.some((e) => e.type === 'win')) collect(p, run);
  return events;
}

/** 戦で拾った煮物を受け取る。枠が空いていれば、すぐ効く */
export function collect(p: Progress, run: Run): void {
  if (!run.foundRelics.length) return;
  for (const id of run.foundRelics) gainRelic(p, id, run.stew);
  syncRelics(p.course, run);
}
