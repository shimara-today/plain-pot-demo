import type { RelicId } from '../core/data/relics.ts';
import { DEFAULT_TUNE, type Tune } from '../core/data/tune.ts';
import { emptyProgress, emptyStew, lapOf, settle, stewDone, toggleRelic, type HuntResult, type Progress, type Stew } from '../core/progress.ts';
import { act, newRun } from '../core/run.ts';
import type { Action, GameEvent, Run } from '../core/types.ts';
import { createStore } from '../platform/save.ts';

const store = createStore(() => window.localStorage);

/** 画面をまたいで使う、今の狩りと記録。変えたら必ず保存する */
class Session {
  progress: Progress = store.loadProgress();
  run: Run | null = store.loadRun();
  result: HuntResult | null = null;
  /** 新しい狩りに使う数値。デバッグ画面を開いた時だけ、変えた値になる */
  tune: Tune = DEFAULT_TUNE;

  get canSave(): boolean {
    return store.ok;
  }
  get stew(): Stew {
    return this.progress.stew;
  }
  /** 今の周。煮が終わっていれば最後の周 */
  get lap(): number {
    return this.run?.lap ?? lapOf(this.stew);
  }
  /** 今使えるレリック。煮が終わったら没収 */
  get owned(): readonly RelicId[] {
    return stewDone(this.stew) ? [] : this.stew.owned;
  }

  /** 次の狩りを始める。煮が終わっていたら、新しい煮にする */
  begin(seed = (Math.random() * 2 ** 31) | 0): void {
    if (stewDone(this.stew)) this.progress.stew = emptyStew();
    this.result = null;
    this.run = newRun(seed, this.stew.equipped, this.tune, lapOf(this.stew));
    this.save();
  }

  /** 今の煮を捨てて、1周目から始める。図鑑は残る */
  restart(): void {
    this.progress.stew = emptyStew();
    this.begin();
  }

  act(a: Action): GameEvent[] | null {
    const events = this.run && act(this.run, a);
    if (!events) return null;
    // 狩りの終わりは、演出を待たずに記録する。途中で閉じてもレリックを失わない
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
    if (toggleRelic(this.stew, id)) this.save();
  }

  save(): void {
    store.saveProgress(this.progress);
    store.saveRun(this.run?.phase === 'pot' ? null : this.run);
  }

  /** デバッグ用：保存した数値を使う */
  loadTune(): void {
    this.tune = store.loadTune() ?? structuredClone(DEFAULT_TUNE);
  }

  /** デバッグ用：数値を変える。今の狩りにも効かせる */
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
