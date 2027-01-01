/** コースのログ。行動の前後の状態と、起きたことの一覧から、後で読み返せる形にまとめる。文章は持たない */
import type { EnemyId } from './data/enemies.ts';
import type { GearId } from './data/gear.ts';
import type { RelicId } from './data/relics.ts';
import type { EventId, EventOption, Foe } from './data/road.ts';
import type { StyleId } from './data/styles.ts';
import type { TitleId } from './data/titles.ts';
import { skipsPot, type StewResult } from './progress.ts';
import { MAT_IDS, TRAIT_IDS, type Action, type GameEvent, type Mats, type MatId, type Plus, type Run, type TraitId } from './types.ts';

/** 素材の種類と数 */
export interface LogMat {
  mat: MatId;
  trait?: TraitId;
  n: number;
}
/** 敵。同じ敵が2体以上いる戦では、no で区別する（1から） */
export interface LogFoe {
  k: EnemyId;
  no?: number;
}

/** ターンの中で起きたこと */
export type LogAct =
  /** jar は、壺の中の装備を使った時の壺 */
  | { a: 'use'; k: GearId; jar?: GearId; weak?: number }
  | { a: 'hit'; foe: LogFoe; n: number; guarded: number; kill?: true }
  | { a: 'block' | 'heal' | 'thornsUp' | 'revive'; n: number }
  | { a: 'broke' | 'usedUp' | 'bite'; k: GearId }
  | { a: 'attack'; foe: LogFoe; n: number; blocked: number }
  | { a: 'guard' | 'threaten'; foe: LogFoe; n: number }
  | { a: 'charge' | 'enrage'; foe: LogFoe }
  | { a: 'thorns'; foe: LogFoe; n: number; kill?: true };

export type LogEntry =
  /** 煮会の始め */
  | { t: 'stew'; stew: number; hp: number; max: number; style: StyleId | null; relics: RelicId[]; gear: GearId[] }
  /** 戦と出来事の始め。ログの区切りになる */
  | { t: 'fight'; stew: number; fight: number; all: number; foes: Foe[] }
  | { t: 'event'; stew: number; fight: number; all: number; event: EventId }
  /** hp は、敵が動いた後の体力 */
  | { t: 'turn'; n: number; hero: LogAct[]; foes: LogAct[]; hp: number }
  | { t: 'win'; got: LogMat[]; heal: number; relics: RelicId[]; jar?: true }
  | { t: 'lose' }
  | { t: 'repair' | 'mix'; k: GearId; mats: LogMat[]; lv: number; great?: true; heal: number }
  | { t: 'reforge'; from: GearId; k: GearId; mats: LogMat[]; heal: number }
  /** old は、入れ替えて捨てた装備 */
  | { t: 'craft'; k: GearId; mats: LogMat[]; old?: GearId; heal: number }
  | { t: 'drink'; mats: LogMat[]; plus: Plus }
  | { t: 'stuff'; k: GearId; jar: GearId }
  /** 拾った不思議な壺。old がなければ置いていった */
  | { t: 'jar'; old?: GearId; heal: number }
  | { t: 'discard'; k: GearId; heal: number }
  /** hp は体力の増減 */
  | { t: 'choice'; option: EventOption; paid: LogMat[]; got: LogMat[]; hp: number; k?: GearId; jar?: true }
  | { t: 'relic'; id: RelicId; on: boolean }
  | { t: 'style'; id: StyleId; on: boolean }
  | { t: 'pot'; mats: Mats; relic: RelicId | null; bonusHp: number }
  | { t: 'title'; id: TitleId };

const KINDS: Record<LogEntry['t'], true> = {
  stew: true, fight: true, event: true, turn: true, win: true, lose: true, repair: true, mix: true, reforge: true, craft: true, drink: true,
  stuff: true, jar: true, discard: true, choice: true, relic: true, style: true, pot: true, title: true,
};
export const isLogEntry = (x: unknown): x is LogEntry => !!x && typeof x === 'object' && Object.hasOwn(KINDS, String((x as LogEntry).t));

/** これより長いログは、古い方から捨てる。ふつうのコースは数百 */
export const LOG_MAX = 5000;

export const stewEntry = (run: Run): LogEntry => {
  const { hp, max } = run.heroes[0]!;
  return { t: 'stew', stew: run.stew, hp, max, style: run.style, relics: [...run.relics], gear: run.gear.map((g) => g.k) };
};

/** 今いる戦か出来事。ログのない途中の煮会を、途中から残し始める時にも使う */
export function placeEntry(run: Run): LogEntry {
  const at = { stew: run.stew, fight: run.fight, all: run.path.length };
  if (run.event) return { t: 'event', ...at, event: run.event };
  return { t: 'fight', ...at, foes: (run.battle?.enemies ?? []).map(({ k, strong }) => ({ k, ...(strong ? { strong } : {}) })) };
}

/** 煮会の始め。無限煮会は、行き先を選ぶまで戦がない */
export const startEntries = (run: Run): LogEntry[] => [stewEntry(run), ...(run.fight ? [placeEntry(run)] : [])];

/** a から b で増えた素材 */
function moreMats(a: Run, b: Run): LogMat[] {
  const out: LogMat[] = [];
  for (const mat of MAT_IDS) {
    const n = b.mats[mat] - a.mats[mat];
    if (n > 0) out.push({ mat, n });
    for (const trait of TRAIT_IDS) {
      const m = (b.fine[mat][trait] ?? 0) - (a.fine[mat][trait] ?? 0);
      if (m > 0) out.push({ mat, trait, n: m });
    }
  }
  return out;
}

/** 行動1回分のログ。was は行動する前、run は行動した後の状態 */
export function logOf(was: Run, a: Action, events: readonly GameEvent[], run: Run): LogEntry[] {
  const kind = (id: number): GearId => (was.gear.find((g) => g.id === id) ?? run.gear.find((g) => g.id === id))!.k;
  const heal = events.reduce((n, e) => n + (e.type === 'heal' ? e.amount : 0), 0);
  const spent = moreMats(run, was);
  const out: LogEntry[] = a.type === 'useGear' ? [turnOf(was, events, kind)] : [];
  for (const e of events) {
    switch (e.type) {
      case 'win':
        out.push({ t: 'win', got: moreMats(was, run), heal: e.hp - lastHp(was, events), relics: e.relics ?? [], ...(gotJar(was, run) ? { jar: true } : {}) });
        break;
      case 'lose':
        out.push({ t: 'lose' });
        break;
      case 'battleStart':
      case 'eventStart':
        out.push(placeEntry(run));
        break;
      case 'repaired':
      case 'mixed':
        out.push({ t: e.type === 'mixed' ? 'mix' : 'repair', k: kind(e.gearId), mats: spent, lv: run.gear.find((g) => g.id === e.gearId)!.lv, ...(e.great ? { great: true } : {}), heal });
        break;
      case 'reforged':
        out.push({ t: 'reforge', from: kind(e.gearId), k: e.k, mats: spent, heal });
        break;
      case 'crafted':
        out.push({ t: 'craft', k: e.k, mats: spent, ...(e.replacedId === null ? {} : { old: kind(e.replacedId) }), heal });
        break;
      case 'drunk':
        out.push({ t: 'drink', mats: spent, plus: { ...e.plus } });
        break;
      case 'stuffed':
        out.push({ t: 'stuff', k: e.k, jar: kind(e.jarId) });
        break;
      case 'discarded':
        out.push({ t: 'discard', k: kind(e.gearId), heal });
        break;
      case 'eventDone':
        out.push({
          t: 'choice', option: e.option, paid: spent, got: moreMats(was, run), hp: run.heroes[0]!.hp - was.heroes[0]!.hp,
          ...(a.type === 'chooseEvent' && e.option === 'hammer' ? { k: kind(a.gearId!) } : {}),
          ...(gotJar(was, run) ? { jar: true } : {}),
        });
        break;
    }
  }
  if (a.type === 'takeJar') out.push({ t: 'jar', ...(a.replaceId === undefined ? {} : { old: kind(a.replaceId) }), heal });
  return out;
}

/** 戦か出来事で、不思議な壺を拾った */
const gotJar = (was: Run, run: Run): boolean => (run.found && !was.found) || run.gear.some((g) => g.k === 'oddJar' && !was.gear.some((x) => x.id === g.id));

/** 勝って回復する前の体力 */
const lastHp = (was: Run, events: readonly GameEvent[]): number =>
  events.reduce((hp, e) => (e.type === 'heal' || e.type === 'enemyAttack' || e.type === 'revive' ? e.hp : hp), was.heroes[0]!.hp);

function turnOf(was: Run, events: readonly GameEvent[], kind: (id: number) => GearId): LogEntry {
  const b = was.battle!;
  const foe = (id: number): LogFoe => {
    const { k } = b.enemies[id]!;
    const same = b.enemies.filter((e) => e.k === k);
    return same.length > 1 ? { k, no: same.findIndex((e) => e.id === id) + 1 } : { k };
  };
  const hero: LogAct[] = [];
  const foes: LogAct[] = [];
  /** 敵が動き始めた。トゲと回復は、どちらの番でも起きる */
  let theirs = false;
  /** 続けて攻撃している敵の番号 */
  let attacker = -1;
  const healed = (n: number) => {
    const list = theirs ? foes : hero;
    const last = list.at(-1);
    if (!n) return;
    if (last?.a === 'heal') last.n += n;
    else list.push({ a: 'heal', n });
  };
  const their = (x: LogAct) => {
    theirs = true;
    foes.push(x);
  };
  for (const e of events) {
    switch (e.type) {
      case 'useGear': {
        const card = e.gearId ? kind(e.gearId) : 'fist';
        hero.push({ a: 'use', k: e.k, ...(card === e.k ? {} : { jar: card }), ...(e.weak ? { weak: e.weak } : {}) });
        break;
      }
      case 'hit':
        hero.push({ a: 'hit', foe: foe(e.enemyId), n: e.dmg, guarded: e.guarded, ...(e.hp ? {} : { kill: true }) });
        break;
      case 'block':
        hero.push({ a: 'block', n: e.amount });
        break;
      case 'thornsUp':
        hero.push({ a: 'thornsUp', n: e.amount });
        break;
      case 'heal':
        healed(e.amount);
        break;
      case 'gearBroke':
        (theirs ? foes : hero).push({ a: 'broke', k: kind(e.gearId) });
        break;
      case 'usedUp':
        hero.push({ a: 'usedUp', k: e.k });
        break;
      case 'bite':
        their({ a: 'bite', k: kind(e.gearId) });
        break;
      case 'enemyAttack': {
        // 連続攻撃は、1つにまとめる
        const last = attacker === e.enemyId ? foes.find((x) => x.a === 'attack' && same(x.foe, foe(e.enemyId))) : undefined;
        attacker = e.enemyId;
        if (last?.a === 'attack') {
          last.n += e.dmg;
          last.blocked += e.blocked;
        } else their({ a: 'attack', foe: foe(e.enemyId), n: e.dmg, blocked: e.blocked });
        break;
      }
      case 'thorns': {
        const last = foes.find((x) => x.a === 'thorns' && same(x.foe, foe(e.enemyId)));
        if (last?.a === 'thorns') {
          last.n += e.dmg;
          if (!e.hp) last.kill = true;
        } else their({ a: 'thorns', foe: foe(e.enemyId), n: e.dmg, ...(e.hp ? {} : { kill: true }) });
        break;
      }
      case 'enemyGuard':
        their({ a: 'guard', foe: foe(e.enemyId), n: e.amount });
        break;
      case 'threaten':
        their({ a: 'threaten', foe: foe(e.enemyId), n: e.amount });
        break;
      case 'enemyCharge':
        their({ a: 'charge', foe: foe(e.enemyId) });
        break;
      case 'enrage':
        their({ a: 'enrage', foe: foe(e.enemyId) });
        break;
      case 'revive':
        their({ a: 'revive', n: e.hp });
        break;
    }
  }
  return { t: 'turn', n: b.turn, hero, foes, hp: lastHp(was, events) };
}

const same = (a: LogFoe, b: LogFoe): boolean => a.k === b.k && a.no === b.no;

/** 煮物の付け外し。すぐ元に戻したら、なかったことにする */
export function addToggle(log: LogEntry[], x: Extract<LogEntry, { t: 'relic' | 'style' }>): void {
  const last = log.at(-1);
  if (last?.t === x.t && last.id === x.id && last.on !== x.on) log.pop();
  else log.push(x);
}

/** 煮会の終わり。煮会3以降に負けた時は、大釜を通らない */
export function endEntries(r: StewResult): LogEntry[] {
  return [
    ...(skipsPot(r.stew, r.win) ? [] : [{ t: 'pot' as const, mats: { ...r.mats }, relic: r.relic?.id ?? null, bonusHp: r.bonusHp }]),
    ...r.titles.map((id) => ({ t: 'title' as const, id })),
  ];
}

/** ログの1区切り。1つの戦（か出来事）と、その後の小釜 */
export interface LogPart {
  stew: number;
  entries: LogEntry[];
}

/** 煮会の始めと最初の戦は、1つの区切りにまとめる */
export function partsOf(log: readonly LogEntry[]): LogPart[] {
  const out: LogPart[] = [];
  let last: LogEntry | undefined;
  for (const e of log) {
    const head = e.t === 'stew' || ((e.t === 'fight' || e.t === 'event') && last?.t !== 'stew');
    if (head) out.push({ stew: e.stew, entries: [e] });
    // 古い方を捨てた時は、区切りの前に残りがある
    else if (!out.length) out.push({ stew: 'stew' in e ? e.stew : 0, entries: [e] });
    else out.at(-1)!.entries.push(e);
    last = e;
  }
  return out;
}
