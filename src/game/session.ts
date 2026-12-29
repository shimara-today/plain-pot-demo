import type { Progress, HuntResult } from '../core/progress.ts';
import { settle } from '../core/progress.ts';
import type { RelicId } from '../core/data/relics.ts';
import { act, newRun } from '../core/run.ts';
import type { Action, GameEvent, Run } from '../core/types.ts';
import { createStore } from '../platform/save.ts';

const store = createStore(() => window.localStorage);

/** 画面をまたいで使う、今の狩りと記録。変えたら必ず保存する */
class Session {
  progress: Progress = store.loadProgress();
  run: Run | null = store.loadRun();
  result: HuntResult | null = null;

  get canSave(): boolean {
    return store.ok;
  }

  begin(): void {
    this.run = newRun((Math.random() * 2 ** 31) | 0, this.progress.equipped as RelicId[]);
    store.saveRun(this.run);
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

  saveProgress(): void {
    store.saveProgress(this.progress);
  }
}

export const session = new Session();
