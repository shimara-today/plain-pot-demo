import { ENEMIES } from '../core/data/enemies.ts';
import { GEAR_IDS } from '../core/data/gear.ts';
import { RELIC_IDS, RELIC_SLOTS, type RelicId } from '../core/data/relics.ts';
import { STYLE_IDS, type StyleId } from '../core/data/styles.ts';
import { changedOnly, readTune, type Tune } from '../core/data/tune.ts';
import { STEWS, emptyProgress, emptyCourse, type StewRecord, type Progress, type Course } from '../core/progress.ts';
import type { Gear, Run } from '../core/types.ts';

/** 途中経過の形を変えたら上げる。古い途中経過は捨て、レリックは残す */
export const RUN_VERSION = 3;
const PROGRESS_KEY = 'plain-pot/progress';
const RUN_KEY = 'plain-pot/run';
const TUNE_KEY = 'plain-pot/debug-tune';

export type KeyValue = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export interface SaveStore {
  loadProgress(): Progress;
  saveProgress(p: Progress): void;
  loadRun(): Run | null;
  /** null なら途中経過を消す */
  saveRun(run: Run | null): void;
  /** デバッグ画面で変えた数値。なければ null */
  loadTune(): Tune | null;
  saveTune(t: Tune | null): void;
  /** 書き込みに失敗していないか */
  readonly ok: boolean;
}

const count = (v: unknown): number => (Number.isInteger(v) && (v as number) >= 0 ? (v as number) : 0);
const relicList = (v: unknown): RelicId[] =>
  Array.isArray(v) ? [...new Set(v)].filter((x): x is RelicId => RELIC_IDS.includes(x)) : [];

const styleList = (v: unknown): StyleId[] =>
  Array.isArray(v) ? [...new Set(v)].filter((x): x is StyleId => STYLE_IDS.includes(x)) : [];

const goodGear = (g: Gear): boolean =>
  !!g && GEAR_IDS.includes(g.k) && g.k !== 'fist' && [g.id, g.d, g.max, g.up].every(Number.isInteger) && g.d >= 0 && g.d <= g.max;

function readCourse(v: unknown): Course {
  if (!v || typeof v !== 'object') return emptyCourse();
  const o = v as Record<string, unknown>;
  const owned = relicList(o.owned);
  const stews = (Array.isArray(o.stews) ? o.stews : []).slice(0, STEWS).map(
    (h): StewRecord => ({ win: h?.win === true, fight: count(h?.fight), turns: count(h?.turns), relic: relicList([h?.relic])[0] ?? null }),
  );
  return {
    stews,
    owned,
    equipped: relicList(o.equipped).filter((x) => owned.includes(x)).slice(0, RELIC_SLOTS),
    style: styleList([o.style])[0] ?? null,
    offer: styleList(o.offer),
    lost: count(o.lost),
    chest: (Array.isArray(o.chest) ? (o.chest as Gear[]) : []).filter(goodGear),
  };
}

export function readProgress(text: string | null): Progress {
  try {
    const o = JSON.parse(text ?? 'null');
    if (!o || typeof o !== 'object') return emptyProgress();
    const course = readCourse(o.course);
    // 以前の記録は、レリックの置き場が違う。どれも図鑑に移す（stew は、以前のコースの名前）
    const codex = relicList([...relicList(o.codex), ...relicList(o.owned), ...relicList(o.stew?.owned), ...course.owned]);
    return { codex, plays: count(o.plays), wins: count(o.wins), course };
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
      (r.battle?.enemies ?? []).every((e) => e.k in ENEMIES && Number.isFinite(e.hp) && Number.isFinite(e.weak) && typeof e.half === 'boolean') &&
      r.gear.every(goodGear) &&
      (r.style === null || STYLE_IDS.includes(r.style)) &&
      [r.heroes[0]!.thorns, r.heroes[0]!.weak, r.stats.reforge].every(Number.isInteger) &&
      r.path.length >= r.fight &&
      Number.isInteger(r.stew) &&
      r.stew >= 1 &&
      r.path.flat().every((k) => k in ENEMIES) &&
      Number.isFinite(r.r) &&
      Number.isFinite(r.heroes[0]!.hp) &&
      [r.mats.fang, r.mats.hide, r.mats.core].every(Number.isInteger) &&
      Array.isArray(r.relics) &&
      Number.isInteger(r.stats.turns);
    return good ? { ...r, tune: readTune(r.tune) } : null;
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
    loadTune: () => {
      try {
        const v = JSON.parse(get(TUNE_KEY) ?? 'null');
        return v && readTune(v);
      } catch {
        return null;
      }
    },
    // 変えた項目だけを残す。残りは、その時の初期値に従う
    saveTune: (t) => set(TUNE_KEY, t && JSON.stringify(changedOnly(t))),
    get ok() {
      return ok;
    },
  };
}
