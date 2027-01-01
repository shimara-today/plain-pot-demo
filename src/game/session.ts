import type { RelicId } from '../core/data/relics.ts';
import { isExtra } from '../core/data/extra.ts';
import type { StyleId } from '../core/data/styles.ts';
import type { TitleId } from '../core/data/titles.ts';
import { changedOnly, DEFAULT_TUNE, type Tune } from '../core/data/tune.ts';
import { addToggle, endEntries, logOf, placeEntry, startEntries, type LogEntry } from '../core/log.ts';
import {
  canSwapRelics,
  chooseStyle,
  play,
  courseDone,
  customTune,
  emptyCourse,
  emptyProgress,
  endCourse,
  offerStyles,
  relicsFor,
  settle,
  skipsPot,
  startOf,
  stewNo,
  syncRelics,
  startRecord,
  toggleRelic,
  toggleStyle,
  canToggleStyle,
  type Course,
  type CourseRecord,
  type Progress,
  type StewResult,
} from '../core/progress.ts';
import { newRun } from '../core/run.ts';
import type { TipId } from '../core/tips.ts';
import type { Action, GameEvent, Mats, Run } from '../core/types.ts';
import { createStore, type Settings } from '../platform/save.ts';

const store = createStore(() => window.localStorage);
const newSeed = () => (Math.random() * 2 ** 31) | 0;

/** 画面をまたいで使う、今の煮会と記録。変えたら必ず保存する */
class Session {
  progress: Progress = store.loadProgress();
  run: Run | null = store.loadRun();
  result: StewResult | null = null;
  /** 直近のコースのログ。次のコースを始めるまで残す */
  log: LogEntry[] = store.loadLog();
  /** 音量と揺れ。端末で動きを減らす設定にしている人は、初めは揺らさない */
  readonly settings: Settings = store.loadSettings(!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  /** デバッグ画面を開いた時だけ、変えた値になる */
  private base: Tune = DEFAULT_TUNE;

  /** 新しい煮に使う数値。カスタムゲームなら、そのコースの数値 */
  get tune(): Tune {
    return customTune(this.course) ?? this.base;
  }

  get canSave(): boolean {
    return store.ok;
  }
  get course(): Course {
    return this.progress.course;
  }
  /** 今の煮会の番号。コースが終わっていれば最後の番号 */
  get stew(): number {
    return this.run?.stew ?? stewNo(this.course);
  }
  /** 煮物の画面に、見る物があるか。カスタムゲームでは図鑑に残らないので、持っている分も数える */
  get hasRelics(): boolean {
    return this.progress.codex.length > 0 || this.owned.length > 0;
  }
  /** 今使える煮物。コースが終わったら没収 */
  get owned(): readonly RelicId[] {
    return courseDone(this.course) ? [] : this.course.owned;
  }

  /** 初期煮物を選ぶ所まで進める。コースが終わっていたら、新しいコースにする */
  openCourse(seed = newSeed()): void {
    if (courseDone(this.course)) this.progress.course = emptyCourse();
    if (!this.course.style && !this.course.offer.length) this.course.offer = offerStyles(seed);
    this.result = null;
    this.save();
  }

  /** 初期煮物を選んで、煮会1を始める */
  chooseStyle(style: StyleId, seed?: number): boolean {
    if (!chooseStyle(this.course, style)) return false;
    this.log = [];
    this.begin([], seed);
    return true;
  }

  /** 次の煮会を始める。carry は、前の煮会から引き継ぐ装備の番号。無限煮会へは全部持っていく */
  begin(carry: readonly number[] = [], seed = newSeed()): void {
    const { course, tune } = this;
    const stew = stewNo(course);
    this.result = null;
    this.run = newRun(seed, relicsFor(course, stew), tune, stew, startOf(course, tune, carry, this.progress.title));
    this.log.push(...startEntries(this.run));
    this.save();
  }

  /** 次の煮会を始めた時の状態。保存はしない */
  preview(): Run {
    const { course, tune } = this;
    const stew = stewNo(course);
    return newRun(0, relicsFor(course, stew), tune, stew, startOf(course, tune, [], this.progress.title));
  }

  /** 無限煮会へ進まずに、コースを終える */
  endCourse(): void {
    if (endCourse(this.course)) this.save();
  }

  /** 今のコースを捨てて、初期煮物を選ぶ所から始める。図鑑は残る */
  restart(): void {
    this.progress.course = emptyCourse();
    this.run = null;
    this.openCourse();
  }

  act(a: Action): GameEvent[] | null {
    if (!this.run) return null;
    const was = structuredClone(this.run);
    const events = play(this.progress, this.run, a);
    if (!events) return null;
    // ログのない版で始めた煮会は、途中から残す
    if (!this.log.length && was.fight) this.log.push(placeEntry(was));
    const added = logOf(was, a, events, this.run);
    this.log.push(...added);
    if (events.some((e) => e.type === 'win') || this.course.titled.length) store.saveProgress(this.progress);
    // 最後の煮会に負けた時は、大釜を通らないので、ここで記録する
    if (this.skipsPot) this.finish();
    else {
      store.saveRun(this.run);
      if (added.length) store.saveLog(this.log);
    }
    return events;
  }

  /** 最後の煮会に負けた */
  get skipsPot(): boolean {
    const run = this.run;
    return !!run && run.phase === 'pot' && skipsPot(run.stew, run.win);
  }

  /** 選んだ素材を煮込んで、煮会を終える */
  finish(mats?: Mats): void {
    if (!this.run || this.run.phase !== 'pot') return;
    this.result = settle(this.progress, this.run, mats);
    this.log.push(...endEntries(this.result));
    this.run = null;
    this.save();
  }

  /** 煮物を付け替えられるか。無限煮会の戦や出来事の途中では変えられない */
  get canToggle(): boolean {
    const { run } = this;
    return !run || run.phase === 'pot' || canSwapRelics(run) || !isExtra(run.stew);
  }

  /** 煮物を付け外しする。無限煮会の途中なら、すぐ反映する */
  toggleRelic(id: RelicId): void {
    if (!this.canToggle || !toggleRelic(this.course, id, this.stew)) return;
    if (this.run && canSwapRelics(this.run)) {
      syncRelics(this.course, this.run);
      addToggle(this.log, { t: 'relic', id, on: this.course.equipped.includes(id) });
    }
    this.save();
  }

  /** 持っている装備の数。初期煮物を付けられるかを決める */
  private get gearCount(): number {
    return this.run?.gear.length ?? (isExtra(stewNo(this.course)) ? this.course.chest.length : 0);
  }
  get canToggleStyle(): boolean {
    return this.canToggle && canToggleStyle(this.course, this.run?.tune ?? this.tune, this.gearCount, this.stew);
  }
  toggleStyle(): void {
    if (!this.canToggle || !toggleStyle(this.course, this.run?.tune ?? this.tune, this.gearCount, this.stew)) return;
    if (this.run && canSwapRelics(this.run)) {
      syncRelics(this.course, this.run);
      addToggle(this.log, { t: 'style', id: this.course.style!, on: this.course.styleOn });
    }
    this.save();
  }

  /** 記録から、無限煮会へ進む */
  startRecord(record: CourseRecord): void {
    startRecord(this.progress, record);
    this.log = [];
    this.run = this.result = null;
    this.save();
  }

  /** 称号を付ける。同じ物なら外す */
  wearTitle(id: TitleId): void {
    const p = this.progress;
    if (!p.titles.includes(id)) return;
    p.title = p.title === id ? null : id;
    this.save();
  }

  /** 無限煮会の説明を読んだ */
  readExtra(): void {
    this.progress.toldExtra = true;
    this.save();
  }

  /** カスタムゲームの画面で使う数値 */
  get custom(): Tune {
    return store.loadCustom() ?? structuredClone(DEFAULT_TUNE);
  }
  saveCustom(t: Tune): void {
    store.saveCustom(t);
  }
  /** 今のコースを捨てて、変えた数値でコースを始める。記録と図鑑には残らない */
  startCustom(): void {
    this.progress.course = { ...emptyCourse(), custom: changedOnly(this.custom) };
    this.run = null;
    this.openCourse();
  }

  /** 初回の説明を見終わった */
  told(id: TipId | null): void {
    if (!id || this.progress.tips.includes(id)) return;
    this.progress.tips.push(id);
    this.save();
  }

  change(s: Partial<Settings>): void {
    store.saveSettings(Object.assign(this.settings, s));
  }

  save(): void {
    store.saveProgress(this.progress);
    store.saveRun(this.run);
    store.saveLog(this.log);
  }

  /** デバッグ用：保存した数値を使う */
  loadTune(): void {
    this.base = store.loadTune() ?? structuredClone(DEFAULT_TUNE);
  }

  /** デバッグ用：数値を変える。今の煮会にも反映する */
  setTune(t: Tune): void {
    if (this.course.custom) this.course.custom = changedOnly(t);
    else {
      this.base = t;
      store.saveTune(t);
    }
    if (this.run) {
      this.run.tune = structuredClone(t);
    }
    this.save();
  }

  /** デバッグ用：記録をすべて消す */
  wipe(): void {
    this.progress = emptyProgress();
    this.log = [];
    this.run = null;
    this.result = null;
    this.save();
  }
}

export const session = new Session();
