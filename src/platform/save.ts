import { ENEMIES } from '../core/data/enemies.ts';
import { STEWS } from '../core/data/extra.ts';
import { GEAR_IDS, isJar } from '../core/data/gear.ts';
import { EVENT_IDS, type Road } from '../core/data/road.ts';
import { countOf, RELIC_IDS, relicSlots, type RelicId } from '../core/data/relics.ts';
import { STYLE_IDS, type StyleId } from '../core/data/styles.ts';
import { TITLE_IDS, type TitleId } from '../core/data/titles.ts';
import { changedOnly, readTune, type Tune } from '../core/data/tune.ts';
import { isLogEntry, LOG_MAX, type LogEntry } from '../core/log.ts';
import { equipRest, emptyProgress, emptyCourse, RECORD_MAX, recordOf, stackOf, usedSlots, type CourseRecord, type StewRecord, type Progress, type Course } from '../core/progress.ts';
import { LANGS, type Lang } from '../i18n/index.ts';
import { TIP_IDS } from '../core/tips.ts';
import { MAT_IDS, PLUS_KEYS, TRAIT_IDS, type Gear, type Run } from '../core/types.ts';

/** 途中経過の形を変えたら上げる。古い途中経過は捨て、煮物は残す */
export const RUN_VERSION = 6;
/** ログの形を変えたら上げる。古いログだけを捨て、途中経過は残す */
export const LOG_VERSION = 1;
const LOG_KEY = 'plain-pot/log';
const PROGRESS_KEY = 'plain-pot/progress';
const RUN_KEY = 'plain-pot/run';
const TUNE_KEY = 'plain-pot/debug-tune';
const CUSTOM_KEY = 'plain-pot/custom-tune';
const SETTINGS_KEY = 'plain-pot/settings';

/** 音量の段。0は鳴らさない */
export const VOLUME_MAX = 5;
export interface Settings {
  sfx: number;
  bgm: number;
  /** 画面全体を揺らす */
  shake: boolean;
  /** null なら、まだ選んでいない */
  lang: Lang | null;
}

export type KeyValue = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export interface SaveStore {
  loadProgress(): Progress;
  saveProgress(p: Progress): void;
  loadRun(): Run | null;
  /** null なら途中経過を消す */
  saveRun(run: Run | null): void;
  /** 直近のコースのログ */
  loadLog(): LogEntry[];
  saveLog(log: readonly LogEntry[]): void;
  /** デバッグ画面で変えた数値。なければ null */
  loadTune(): Tune | null;
  saveTune(t: Tune | null): void;
  /** カスタムゲームの画面で変えた数値。なければ null */
  loadCustom(): Tune | null;
  saveCustom(t: Tune | null): void;
  /** shake は、まだ選んでいない時の値 */
  loadSettings(shake: boolean): Settings;
  saveSettings(s: Settings): void;
  /** 書き込みに失敗していないか */
  readonly ok: boolean;
}

const count = (v: unknown): number => (Number.isInteger(v) && (v as number) >= 0 ? (v as number) : 0);
/** 知らない名前と重なりを除く */
const idList = <T extends string>(ids: readonly T[], v: unknown): T[] =>
  Array.isArray(v) ? [...new Set(v)].filter((x): x is T => ids.includes(x)) : [];
const relicList = (v: unknown): RelicId[] => idList(RELIC_IDS, v);
const titleList = (v: unknown): TitleId[] => idList(TITLE_IDS, v);
const styleList = (v: unknown): StyleId[] => idList(STYLE_IDS, v);

const goodGear = (g: Gear): boolean =>
  !!g &&
  GEAR_IDS.includes(g.k) &&
  g.k !== 'fist' &&
  [g.id, g.d, g.max, g.up, g.lv].every(Number.isInteger) &&
  g.d >= 0 &&
  g.d <= g.max &&
  goodPlus(g.plus) &&
  // 壺だけが中身を持ち、壺の中に壺はない
  (isJar(g.k) ? Array.isArray(g.inside) && g.inside.every((x) => goodGear(x) && !isJar(x.k)) : g.inside === undefined);

const goodPlus = (plus: unknown): boolean =>
  Object.entries(plus ?? {}).every(([k, v]) => (PLUS_KEYS as readonly string[]).includes(k) && Number.isFinite(v));

const goodRoad = (r: Road): boolean =>
  'foes' in r ? r.foes.length > 0 && r.foes.every((f) => f.k in ENEMIES) : EVENT_IDS.includes(r.event);

function readCourse(v: unknown): Course {
  if (!v || typeof v !== 'object') return emptyCourse();
  const o = v as Record<string, unknown>;
  const owned = relicList(o.owned);
  const stews = (Array.isArray(o.stews) ? o.stews : []).slice(0, 999).map(
    (h): StewRecord => ({ win: h?.win === true, fight: count(h?.fight), turns: count(h?.turns), relic: relicList([h?.relic])[0] ?? null }),
  );
  const counts = (o.counts ?? {}) as Partial<Record<RelicId, unknown>>;
  const have = { counts: Object.fromEntries(owned.map((id) => [id, Math.max(1, count(counts[id]))])) };
  // 持っている数と枠を超えて付けることはできない
  const equipped = (Array.isArray(o.equipped) ? o.equipped : []).filter((x, i, all) => owned.includes(x) && countOf(all.slice(0, i), x) < stackOf(have, x, stews.length + 1));
  const course: Course = {
    stews,
    owned,
    equipped: [],
    ...have,
    ended: o.ended === true,
    style: styleList([o.style])[0] ?? null,
    // 以前のコースの初期煮物は、付けている初期煮物として読む
    styleOn: o.styleOn !== false,
    bonusHp: count(o.bonusHp),
    titled: titleList(o.titled),
    offer: styleList(o.offer),
    lost: count(o.lost),
    // 以前の装備には、段がない
    chest: (Array.isArray(o.chest) ? (o.chest as Gear[]) : []).map((g) => g && { ...g, lv: g.lv ?? 0 }).filter(goodGear),
    custom: o.custom && typeof o.custom === 'object' ? changedOnly(readTune(o.custom)) : null,
  };
  course.equipped = equipped.slice(0, relicSlots(stews.length + 1) - usedSlots(course));
  // M2.8までのコースは、重ねた煮物を1つずつしか書いていない。styleOn がないことで見分ける
  if (o.styleOn === undefined) equipRest(course, stews.length + 1);
  return course;
}

function readRecords(v: unknown): CourseRecord[] {
  return (Array.isArray(v) ? v : []).slice(0, RECORD_MAX).map((r) => recordOf(readCourse(r))).filter((r) => r.stews.length === STEWS && r.style);
}

export function readProgress(text: string | null): Progress {
  try {
    const o = JSON.parse(text ?? 'null');
    if (!o || typeof o !== 'object') return emptyProgress();
    const course = readCourse(o.course);
    // 以前の記録は、煮物の置き場が違う。どれも図鑑に移す（stew は、以前のコースの名前）
    const codex = relicList([...relicList(o.codex), ...relicList(o.owned), ...relicList(o.stew?.owned), ...course.owned]);
    const titles = titleList(o.titles);
    const title = titles.find((x) => x === o.title) ?? null;
    return { codex, plays: count(o.plays), wins: count(o.wins), best: count(o.best), titles, title, records: readRecords(o.records), toldExtra: o.toldExtra === true, tips: idList(TIP_IDS, o.tips), course };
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
      ['battle', 'camp', 'road', 'event', 'pot'].includes(r.phase) &&
      (r.phase !== 'road' || r.road.length > 0) &&
      (r.phase !== 'event' || EVENT_IDS.includes(r.event!)) &&
      r.road.every(goodRoad) &&
      MAT_IDS.every((m) => Object.entries(r.fine[m]).every(([k, n]) => (TRAIT_IDS as readonly string[]).includes(k) && Number.isInteger(n))) &&
      goodPlus(r.brew) &&
      r.foundRelics.every((id) => RELIC_IDS.includes(id)) &&
      Number.isInteger(r.revived) &&
      (r.phase !== 'battle' || r.battle!.enemies.some((e) => e.hp > 0)) &&
      (r.battle?.enemies ?? []).every((e) => e.k in ENEMIES && Number.isFinite(e.hp) && Number.isFinite(e.weak) && typeof e.half === 'boolean') &&
      r.gear.every(goodGear) &&
      (r.style === null || STYLE_IDS.includes(r.style)) &&
      (r.title === null || TITLE_IDS.includes(r.title)) &&
      Number.isInteger(r.bonusHp) &&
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

export function readLog(text: string | null): LogEntry[] {
  try {
    const o = JSON.parse(text ?? 'null');
    return o?.version === LOG_VERSION && Array.isArray(o.log) && o.log.every(isLogEntry) ? o.log : [];
  } catch {
    return [];
  }
}

export function readSettings(text: string | null, shake = true): Settings {
  const volume = (v: unknown, fallback: number): number => (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= VOLUME_MAX ? (v as number) : fallback);
  let o: Partial<Record<keyof Settings, unknown>> = {};
  try {
    o = JSON.parse(text ?? 'null') ?? {};
  } catch {
    // 読めなければ、初期値にする
  }
  return { sfx: volume(o.sfx, 2), bgm: volume(o.bgm, 3), shake: typeof o.shake === 'boolean' ? o.shake : shake, lang: LANGS.find((x) => x === o.lang) ?? null };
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
  const readKey = (k: string): Tune | null => {
    try {
      const v = JSON.parse(get(k) ?? 'null');
      return v && readTune(v);
    } catch {
      return null;
    }
  };
  // 変えた項目だけを残す。残りは、その時の初期値に従う
  const writeKey = (k: string, t: Tune | null) => set(k, t && JSON.stringify(changedOnly(t)));
  return {
    loadProgress: () => readProgress(get(PROGRESS_KEY)),
    saveProgress: (p) => set(PROGRESS_KEY, JSON.stringify(p)),
    loadRun: () => readRun(get(RUN_KEY)),
    saveRun: (run) => set(RUN_KEY, run && JSON.stringify({ version: RUN_VERSION, run })),
    loadLog: () => readLog(get(LOG_KEY)),
    saveLog: (log) => set(LOG_KEY, log.length ? JSON.stringify({ version: LOG_VERSION, log: log.slice(-LOG_MAX) }) : null),
    loadTune: () => readKey(TUNE_KEY),
    saveTune: (t) => writeKey(TUNE_KEY, t),
    loadCustom: () => readKey(CUSTOM_KEY),
    saveCustom: (t) => writeKey(CUSTOM_KEY, t),
    loadSettings: (shake) => readSettings(get(SETTINGS_KEY), shake),
    saveSettings: (s) => set(SETTINGS_KEY, JSON.stringify(s)),
    get ok() {
      return ok;
    },
  };
}
