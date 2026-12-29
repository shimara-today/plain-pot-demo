import { ENEMIES } from '../core/data/enemies.ts';
import { GEAR } from '../core/data/gear.ts';
import { RELIC_IDS, RELIC_SLOTS, type RelicId } from '../core/data/relics.ts';
import { emptyProgress, type Progress } from '../core/progress.ts';
import type { Run } from '../core/types.ts';

/** 途中経過の形を変えたら上げる。古い途中経過は捨て、レリックは残す */
export const RUN_VERSION = 1;
const PROGRESS_KEY = 'plain-pot/progress';
const RUN_KEY = 'plain-pot/run';

export type KeyValue = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export interface SaveStore {
  loadProgress(): Progress;
  saveProgress(p: Progress): void;
  loadRun(): Run | null;
  /** null なら途中経過を消す */
  saveRun(run: Run | null): void;
  /** 書き込みに失敗していないか */
  readonly ok: boolean;
}

const count = (v: unknown): number => (Number.isInteger(v) && (v as number) >= 0 ? (v as number) : 0);
const relicList = (v: unknown): RelicId[] =>
  Array.isArray(v) ? [...new Set(v)].filter((x): x is RelicId => RELIC_IDS.includes(x)) : [];

export function readProgress(text: string | null): Progress {
  try {
    const o = JSON.parse(text ?? 'null');
    if (!o || typeof o !== 'object') return emptyProgress();
    const owned = relicList(o.owned);
    const equipped = relicList(o.equipped).filter((x) => owned.includes(x)).slice(0, RELIC_SLOTS);
    return { owned, equipped, plays: count(o.plays), wins: count(o.wins) };
  } catch {
    return emptyProgress();
  }
}

export function readRun(text: string | null): Run | null {
  try {
    const o = JSON.parse(text ?? 'null');
    if (o?.version !== RUN_VERSION) return null;
    const r = o.run as Run;
    const good =
      ['battle', 'camp', 'pot'].includes(r.phase) &&
      (r.phase !== 'battle' || r.battle!.enemies.some((e) => e.hp > 0)) &&
      (r.battle?.enemies ?? []).every((e) => e.k in ENEMIES && Number.isFinite(e.hp) && Number.isFinite(e.weak)) &&
      r.gear.every((g) => g.k in GEAR && Number.isFinite(g.d)) &&
      r.path.length === 5 &&
      r.path.flat().every((k) => k in ENEMIES) &&
      Number.isFinite(r.r) &&
      Number.isFinite(r.heroes[0]!.hp) &&
      [r.mats.fang, r.mats.hide, r.mats.core].every(Number.isInteger) &&
      Array.isArray(r.relics) &&
      Number.isInteger(r.stats.turns);
    return good ? r : null;
  } catch {
    return null;
  }
}

/** 保存できない環境では、閉じるまでの間だけ覚えておく */
export function createStore(getStorage: () => KeyValue): SaveStore {
  const memory = new Map<string, string>();
  let ok = true;
  const attempt = <T>(f: (s: KeyValue) => T): T | undefined => {
    try {
      return f(getStorage());
    } catch {
      ok = false;
      return undefined;
    }
  };
  const get = (k: string) => attempt((s) => s.getItem(k)) ?? memory.get(k) ?? null;
  const set = (k: string, v: string | null) => {
    if (v === null) memory.delete(k);
    else memory.set(k, v);
    attempt((s) => (v === null ? s.removeItem(k) : s.setItem(k, v)));
  };
  return {
    loadProgress: () => readProgress(get(PROGRESS_KEY)),
    saveProgress: (p) => set(PROGRESS_KEY, JSON.stringify(p)),
    loadRun: () => readRun(get(RUN_KEY)),
    saveRun: (run) => set(RUN_KEY, run && JSON.stringify({ version: RUN_VERSION, run })),
    get ok() {
      return ok;
    },
  };
}
