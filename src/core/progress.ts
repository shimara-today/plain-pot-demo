import { potMats, relicOf, type RelicResult } from './cauldron.ts';
import { isExtra, STEWS } from './data/extra.ts';
import { countOf, relicSlots, type RelicId } from './data/relics.ts';
import { STYLE_IDS, STYLE_OFFER, type StyleId } from './data/styles.ts';
import type { TitleId } from './data/titles.ts';
import { readTune, type Tune } from './data/tune.ts';
import { rnd } from './rng.ts';
import type { TipId } from './tips.ts';
import type { Start } from './run.ts';
import { maxHp, slotsOf, startGear } from './style.ts';
import { MAT_IDS, type Gear, type Mats, type Run, type Stats } from './types.ts';
import { titlesFor } from './titles.ts';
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
  /** 付けている煮物。無限煮会では、重ねた数だけ同じ物が並び、その数だけ枠を使う */
  equipped: RelicId[];
  /** 同じ煮物を作った数。無限煮会では、数だけ効果が増える */
  counts: Partial<Record<RelicId, number>>;
  /** 煮会3より後で、自分で終えた */
  ended: boolean;
  /** 選んだ初期煮物 */
  style: StyleId | null;
  /** 初期煮物を付けている */
  styleOn: boolean;
  /** 大釜に入れなかった素材で増えた最大体力 */
  bonusHp: number;
  /** 今の煮会で手に入れた称号。結果の画面で見せる */
  titled: TitleId[];
  /** 初期煮物の候補。選び直せないように、出した時に残す */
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

/** 煮会3に勝った時のコース。ここから無限煮会を始められる */
export type CourseRecord = Pick<Course, 'stews' | 'owned' | 'equipped' | 'counts' | 'style' | 'styleOn' | 'bonusHp' | 'lost' | 'chest'>;
export const RECORD_MAX = 5;

/** 付けている初期煮物。外していれば null */
export const activeStyle = (c: Course): StyleId | null => (c.styleOn ? c.style : null);
/** 使っている煮物の枠。初期煮物も1つ使う */
export const usedSlots = (c: Course): number => c.equipped.length + (activeStyle(c) ? 1 : 0);

/** コースをまたいで残るもの */
export interface Progress {
  /** 一度でも手に入れた煮物 */
  codex: RelicId[];
  plays: number;
  wins: number;
  /** 勝った中で、一番先の煮会 */
  best: number;
  /** 手に入れた称号と、付けている称号 */
  titles: TitleId[];
  title: TitleId | null;
  /** 新しい順 */
  records: CourseRecord[];
  /** 無限煮会の説明を読んだ */
  toldExtra: boolean;
  /** もう見た、初回の説明 */
  tips: TipId[];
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
  /** 入れなかった素材で増えた最大体力 */
  bonusHp: number;
  titles: TitleId[];
}

export const emptyCourse = (): Course => ({ stews: [], owned: [], equipped: [], counts: {}, ended: false, style: null, styleOn: true, bonusHp: 0, titled: [], offer: [], lost: 0, chest: [], custom: null });
export const emptyProgress = (): Progress => ({ codex: [], plays: 0, wins: 0, best: 0, titles: [], title: null, records: [], toldExtra: false, tips: [], course: emptyCourse() });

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

/** その煮会で付けられる、同じ煮物の数。重ねて付けられるのは無限煮会だけ */
export const stackOf = (c: Pick<Course, 'counts'>, id: RelicId, stew: number): number => (isExtra(stew) ? (c.counts[id] ?? 1) : 1);
/** 空いた枠に入るだけ、持っている数まで付ける */
function equipMore(c: Course, id: RelicId, stew: number): void {
  while (countOf(c.equipped, id) < stackOf(c, id, stew) && usedSlots(c) < relicSlots(stew)) c.equipped.push(id);
}
/** その煮会に持っていく煮物 */
export const relicsFor = (c: Course, stew: number): RelicId[] => (isExtra(stew) ? [...c.equipped] : [...new Set(c.equipped)]);

/** 煮会3以降に負けた煮は、大釜を通らず、煮物を作らない */
export const skipsPot = (stew: number, win: boolean): boolean => stew >= STEWS && !win;

/** 初期煮物の候補を出す。同じシードなら同じ */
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

/** 付けている煮物の残りを、枠に入るだけ付ける */
export function equipRest(c: Course, stew: number): void {
  for (const id of [...c.equipped]) equipMore(c, id, stew);
}

/** カスタムゲームは、図鑑、回数、最高記録、称号、記録の一覧に残さない */
const isRecorded = (c: Course): boolean => !c.custom;

/** 図鑑に載せる。初めて載ったら true */
function addCodex(p: Progress, id: RelicId): boolean {
  if (!isRecorded(p.course) || p.codex.includes(id)) return false;
  p.codex.push(id);
  return true;
}

/** 煮物を手に入れる。stew は、次に付ける煮会の番号。図鑑に初めて載ったら true */
export function gainRelic(p: Progress, id: RelicId, stew = stewNo(p.course)): boolean {
  const first = addCodex(p, id);
  const { counts } = p.course;
  counts[id] = (counts[id] ?? (p.course.owned.includes(id) ? 1 : 0)) + 1;
  const again = p.course.owned.includes(id);
  if (!again) p.course.owned.push(id);
  // 外している煮物は、もう1つ手に入れても外したまま
  if (!again || p.course.equipped.includes(id)) equipMore(p.course, id, stew);
  return first;
}

/** 大釜に入れる素材。選ばなければ全部。持っている数より多くは入らない */
export function chosenMats(run: Run, chosen?: Mats): Mats {
  const m = potMats(run);
  if (chosen) for (const k of MAT_IDS) m[k] = Math.max(0, Math.min(m[k], Math.floor(chosen[k])));
  return m;
}

/** 大釜に入れなかった素材で増える最大体力 */
export function wasteBonus(run: Run, chosen?: Mats): number {
  const [all, put] = [potMats(run), chosenMats(run, chosen)];
  return Math.floor(MAT_IDS.reduce((n, k) => n + all[k] - put[k], 0) / run.tune.wasteHp);
}

/** 終わった煮の素材を大釜で煮込み、次の煮会へ進める。煮会3以降に負けたら、何も作らない */
export function settle(p: Progress, run: Run, chosen?: Mats): StewResult {
  const { course } = p;
  const stew = stewNo(course);
  const last = stew >= STEWS;
  const mats = chosenMats(run, chosen);
  const relic = skipsPot(stew, run.win) ? null : relicOf(mats, run.tune);
  const isNew = !!relic && !course.owned.includes(relic.id);
  const recorded = isRecorded(course);
  if (recorded) p.plays++;
  if (recorded && run.win) {
    p.wins++;
    p.best = Math.max(p.best, stew);
  }
  const firstSeen = !!relic && gainRelic(p, relic.id, stew + 1);
  // 無限煮会からは重ねて付けられるので、付けている物の残りも付ける
  if (stew === STEWS) equipRest(course, stew + 1);
  course.stews.push({ win: run.win, fight: run.fight, turns: run.stats.turns, relic: relic?.id ?? null });
  const hero = run.heroes[0]!;
  course.lost = Math.max(0, hero.max - hero.hp);
  course.chest = run.gear.map((g) => ({ ...g }));
  // げんこつ団子は装備の枠が減るので、装備を全部持っていけない時は外す
  if (isExtra(stew + 1) && course.chest.length > slotsOf(run.tune, activeStyle(course))) course.styleOn = false;
  const bonusHp = skipsPot(stew, run.win) ? 0 : wasteBonus(run, chosen);
  course.bonusHp += bonusHp;
  const titles = course.titled;
  course.titled = [];
  if (stew === STEWS && run.win && recorded) p.records = [recordOf(course), ...p.records].slice(0, RECORD_MAX);
  const count = relic ? (course.counts[relic.id] ?? 1) : 0;
  return { win: run.win, stew, last, mats, relic, isNew, count, firstSeen, stats: { ...run.stats }, bonusHp, titles };
}

/** コースから、記録に残す物だけを取り出す */
export function recordOf({ stews, owned, equipped, counts, style, styleOn, bonusHp, lost, chest }: Course): CourseRecord {
  return structuredClone({ stews, owned, equipped, counts, style, styleOn, bonusHp, lost, chest });
}

/** 記録から新しいコースを始める。次は無限煮会4。自分の記録と、デフォルト記録で使う */
export function startRecord(p: Progress, record: CourseRecord): void {
  p.course = { ...emptyCourse(), ...structuredClone(record) };
  // 以前の記録は、重ねた煮物が1つずつしか入っていない
  equipRest(p.course, STEWS + 1);
  // デフォルト記録の煮物も、図鑑に載る
  for (const id of p.course.owned) addCodex(p, id);
}

/** 休んだ後に、まだ減っている体力 */
export const missingAfterRest = (lost: number, tune: Tune): number => lost - Math.floor((lost * tune.stewHeal) / 100);

/** 今、選んで引き継げる装備の数。最初の装備と合わせて、枠は超えない。無限煮会へは全部持っていくので0 */
export function carryCount(c: Course, tune: Tune): number {
  const n = tune.carry[c.stews.length - 1] ?? 0;
  return courseDone(c) || c.stews.length >= STEWS ? 0 : Math.max(0, Math.min(n, c.chest.length, slotsOf(tune, activeStyle(c)) - startGear(c.style).length));
}

/** 選んだ装備。数を超えた分は持っていかない */
export function carried(c: Course, tune: Tune, ids: readonly number[]): Gear[] {
  return c.chest.filter((g) => ids.includes(g.id)).slice(0, carryCount(c, tune));
}

/** 次の煮会を始める時に、前の煮会から持ってくる物。ids は、引き継ぎで選んだ装備の番号。無限煮会へは全部持っていく。称号はカスタムゲームでは使わない */
export const startOf = (c: Course, tune: Tune, ids: readonly number[] = [], title: TitleId | null = null): Start => ({
  style: activeStyle(c),
  starter: c.style,
  title: c.custom ? null : title,
  bonusHp: c.bonusHp,
  missing: missingAfterRest(c.lost, tune),
  carried: isExtra(stewNo(c)) ? c.chest : carried(c, tune, ids),
});

/** 煮物を外せるか、空いた枠に付けられるか */
export const canToggleRelic = (c: Course, id: RelicId, stew = stewNo(c)): boolean =>
  c.equipped.includes(id) || (c.owned.includes(id) && usedSlots(c) < relicSlots(stew));

/** 煮物を付け外しする。付ける時は、空いた枠に入る数だけ、外す時は全部。変えられなければ false */
export function toggleRelic(c: Course, id: RelicId, stew = stewNo(c)): boolean {
  if (!canToggleRelic(c, id, stew)) return false;
  if (c.equipped.includes(id)) c.equipped = c.equipped.filter((x) => x !== id);
  else equipMore(c, id, stew);
  return true;
}

/** 初期煮物を付け外しできるか。gear は持っている装備の数。げんこつ団子は装備の枠が減るので、入りきらない間は付けられない */
export const canToggleStyle = (c: Course, tune: Tune, gear: number, stew = stewNo(c)): boolean =>
  !!c.style && (c.styleOn || (usedSlots(c) < relicSlots(stew) && gear <= slotsOf(tune, c.style)));

export function toggleStyle(c: Course, tune: Tune, gear: number, stew = stewNo(c)): boolean {
  if (!canToggleStyle(c, tune, gear, stew)) return false;
  c.styleOn = !c.styleOn;
  return true;
}

/** 無限煮会の小釜と行き先の画面では、付け替えた煮物がすぐ反映される */
export const canSwapRelics = (run: Run): boolean => isExtra(run.stew) && (run.phase === 'camp' || run.phase === 'road');

/** 付けている煮物を、途中の煮会に反映する。最大体力は変わるが、増えた分は回復しない */
export function syncRelics(c: Course, run: Run): void {
  run.relics = relicsFor(c, run.stew);
  run.style = activeStyle(c);
  const h = run.heroes[0]!;
  h.max = maxHp(run.tune, run.style, run.relics, run.bonusHp);
  h.hp = Math.min(h.hp, h.max);
}

/** 行動して、戦で拾った煮物を受け取る。画面と自動プレイはこれを使う */
export function play(p: Progress, run: Run, a: Action): GameEvent[] | null {
  const events = act(run, a);
  if (events && isRecorded(p.course))
    for (const id of titlesFor(run, a, events)) {
      if (p.titles.includes(id)) continue;
      p.titles.push(id);
      p.course.titled.push(id);
    }
  if (events?.some((e) => e.type === 'win')) collect(p, run);
  return events;
}

/** 戦で拾った煮物を受け取る。枠が空いていれば、すぐ付く */
export function collect(p: Progress, run: Run): void {
  if (!run.foundRelics.length) return;
  for (const id of run.foundRelics) gainRelic(p, id, run.stew);
  syncRelics(p.course, run);
}
