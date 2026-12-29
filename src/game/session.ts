import type { RelicId } from '../core/data/relics.ts';
import { DEFAULT_TUNE, type Tune } from '../core/data/tune.ts';
import { emptyProgress, emptyCourse, stewNo, settle, courseDone, toggleRelic, type StewResult, type Progress, type Course } from '../core/progress.ts';
import { act, newRun } from '../core/run.ts';
import type { Action, GameEvent, Run } from '../core/types.ts';
import { createStore } from '../platform/save.ts';

const store = createStore(() => window.localStorage);

/** 画面をまたいで使う、今の煮と記録。変えたら必ず保存する */
class Session {
  progress: Progress = store.loadProgress();
  run: Run | null = store.loadRun();
  result: StewResult | null = null;
  /** 新しい煮に使う数値。デバッグ画面を開いた時だけ、変えた値になる */
  tune: Tune = DEFAULT_TUNE;

  get canSave(): boolean {
    return store.ok;
  }
  get course(): Course {
    return this.progress.course;
  }
  /** 今の煮の番号。コースが終わっていれば最後の番号 */
  get stew(): number {
    return this.run?.stew ?? stewNo(this.course);
  }
  /** 今使えるレリック。コースが終わったら没収 */
  get owned(): readonly RelicId[] {
    return courseDone(this.course) ? [] : this.course.owned;
  }

  /** 次の煮を始める。コースが終わっていたら、新しいコースにする */
  begin(seed = (Math.random() * 2 ** 31) | 0): void {
    if (courseDone(this.course)) this.progress.course = emptyCourse();
    this.result = null;
    this.run = newRun(seed, this.course.equipped, this.tune, stewNo(this.course));
    this.save();
  }

  /** 今のコースを捨てて、1煮目から始める。図鑑は残る */
  restart(): void {
    this.progress.course = emptyCourse();
    this.begin();
  }

  act(a: Action): GameEvent[] | null {
    const events = this.run && act(this.run, a);
    if (!events) return null;
    // 煮の終わりは、演出を待たずに記録する。途中で閉じてもレリックを失わない
    if (this.run!.phase === 'pot') this.finish();
    else store.saveRun(this.run);
    return events;
  }

  finish(): void {
    if (!this.run) return;
    this.result = settle(this.progress, this.run);
    store.saveProgress(this.progress);
    store.saveRun(null);
  }

  toggleRelic(id: RelicId): void {
    if (toggleRelic(this.course, id)) this.save();
  }

  save(): void {
    store.saveProgress(this.progress);
    store.saveRun(this.run?.phase === 'pot' ? null : this.run);
  }

  /** デバッグ用：保存した数値を使う */
  loadTune(): void {
    this.tune = store.loadTune() ?? structuredClone(DEFAULT_TUNE);
  }

  /** デバッグ用：数値を変える。今の煮にも効かせる */
  setTune(t: Tune): void {
    this.tune = t;
    store.saveTune(t);
    if (this.run) {
      this.run.tune = structuredClone(t);
      this.save();
    }
  }

  /** デバッグ用：記録をすべて消す */
  wipe(): void {
    this.progress = emptyProgress();
    this.run = null;
    this.result = null;
    this.save();
  }
}

export const session = new Session();
