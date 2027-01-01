import { expect, test } from 'vitest';
import { isLogEntry, logOf, partsOf, placeEntry, startEntries, addToggle, endEntries, type LogEntry } from '../src/core/log.ts';
import { emptyProgress, settle } from '../src/core/progress.ts';
import { act } from '../src/core/run.ts';
import type { Action, Run } from '../src/core/types.ts';
import { logBlocks, logPages, type LogRow } from '../src/game/ui/logText.ts';
import { plain } from '../src/i18n/index.ts';
import { createStore, LOG_VERSION, readLog } from '../src/platform/save.ts';
import { battle, camp, give } from './helpers.ts';

/** 行動し、そのログを返す */
function did(run: Run, a: Action): LogEntry[] {
  const was = structuredClone(run);
  return logOf(was, a, act(run, a)!, run);
}
const lines = (log: LogEntry[]) => logBlocks(log).flatMap((b) => b.rows.map((r) => plain(r.text)));

test('ターンは、自分の番と敵の番に分けて残す。同じ敵は番号で区別する', () => {
  const run = battle([['wolf', 0], ['wolf', 0]]);
  const sword = give(run, 'sword', 1);
  const [turn] = did(run, { type: 'useGear', gearId: sword, targetId: 1 });
  if (turn?.t !== 'turn') throw new Error('ターンのログがない');
  expect(turn.n).toBe(1);
  expect(turn.hero.map((x) => x.a)).toEqual(['use', 'hit', 'broke']);
  expect(turn.hero[1]).toMatchObject({ foe: { k: 'wolf', no: 2 } });
  expect(turn.foes.every((x) => x.a === 'attack')).toBe(true);
  expect(turn.hp).toBe(run.heroes[0]!.hp);
});

test('連続攻撃は1つにまとめ、合計は減った体力と同じ', () => {
  const run = battle([['dragon', 0]]);
  const before = run.heroes[0]!.hp;
  let lost = 0;
  let n = 0;
  for (; n < 4 && run.phase === 'battle'; n++) {
    const [turn] = did(run, { type: 'useGear', gearId: 0, targetId: 0 });
    if (turn?.t !== 'turn') throw new Error('ターンのログがない');
    const hits = turn.foes.filter((x) => x.a === 'attack');
    expect(hits.length).toBeLessThan(2);
    lost += hits.reduce((s, x) => s + x.n, 0);
  }
  expect(before - run.heroes[0]!.hp).toBe(Math.min(before, lost));
});

test('小釜：使った素材、捨てた装備の名前、変わる前の装備の名前が残る', () => {
  const run = camp({ fang: 9, hide: 9, core: 9 });
  while (run.gear.length < 6) give(run, 'wand');
  const old = run.gear[1]!;
  expect(did(run, { type: 'craft', a: 'fang', b: 'core', replaceId: old.id })).toMatchObject([{ t: 'craft', k: 'flame', old: old.k, mats: [{ mat: 'fang', n: 1 }, { mat: 'core', n: 1 }] }]);
  const sword = run.gear.find((g) => g.k === 'sword')!;
  const [forged] = did(run, { type: 'reforge', mat: 'hide', gearId: sword.id });
  expect(forged).toMatchObject({ t: 'reforge', from: 'sword', k: 'leather' });
  expect(did(run, { type: 'discard', gearId: sword.id })).toMatchObject([{ t: 'discard', k: 'leather' }]);
  expect(did(run, { type: 'moveGear', gearId: run.gear[0]!.id, by: 1 })).toEqual([]);
});

test('出来事で減った体力と、手に入れた変わり種が残る', () => {
  const run = camp({}, [], undefined, 4);
  run.phase = 'event';
  run.event = 'oddPot';
  const hp = run.heroes[0]!.hp;
  const [e] = did(run, { type: 'chooseEvent', option: 'taste' });
  expect(e).toMatchObject({ t: 'choice', option: 'taste', paid: [], hp: run.heroes[0]!.hp - hp });
  expect(e?.t === 'choice' && e.got.reduce((n, m) => n + m.n, 0)).toBe(2);
});

test('煮会の始めと最初の戦は1つの区切り。次の戦から、新しい区切り', () => {
  const run = battle([['slime', 0]]);
  const log = [...startEntries(run), placeEntry(run)];
  expect(partsOf(log).map((p) => p.entries.length)).toEqual([2, 1]);
  // 古い方を捨てたログも読める
  expect(partsOf([{ t: 'lose' }, placeEntry(run)]).map((p) => p.stew)).toEqual([0, 1]);
});

test('すぐ元に戻した煮物の付け外しは残さない', () => {
  const log: LogEntry[] = [];
  addToggle(log, { t: 'relic', id: 'fang1', on: false });
  addToggle(log, { t: 'relic', id: 'fang1', on: true });
  expect(log).toEqual([]);
});

test('大釜の結果が残る。煮会3に負けた時は、大釜の行がない', () => {
  const end = (stew: number, win: boolean) => {
    const p = emptyProgress();
    p.course.stews = Array.from({ length: stew - 1 }, () => ({ win: true, fight: 7, turns: 1, relic: null }));
    const run = camp({ fang: 9 }, [], undefined, stew);
    Object.assign(run, { phase: 'pot', win });
    return lines(endEntries(settle(p, run)));
  };
  expect(end(1, true)[0]).toBe('牙×9を大釜に入れた');
  expect(end(3, false)).toEqual([]);
});

test('長い戦は、見出しを付けて次のページに分け、行は落とさない', () => {
  const rows: LogRow[] = [{ kind: 'head', text: '見出し' }, ...Array.from({ length: 30 }, (_, i): LogRow => ({ kind: 'row', text: `${i}` }))];
  const high = (r: LogRow) => (r.kind === 'head' ? 2 : 1);
  const pages = logPages([{ stew: 1, rows }], 12, high);
  expect(pages.length).toBe(3);
  for (const p of pages) {
    expect(p.rows[0]!.kind).toBe('head');
    expect(p.rows.reduce((n, r) => n + high(r), 0)).toBeLessThanOrEqual(12);
  }
  expect(pages.flatMap((p) => p.rows.filter((r) => r.kind === 'row').map((r) => r.text))).toEqual(rows.slice(1).map((r) => r.text));
});

test('保存して読み直せる。読めないログは捨てる', () => {
  const map = new Map<string, string>();
  const open = () => createStore(() => ({ getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) }));
  const log = startEntries(battle([['slime', 0]]));
  open().saveLog(log);
  expect(open().loadLog()).toEqual(log);
  expect(log.every(isLogEntry)).toBe(true);
  for (const bad of ['{', 'null', '[]', `{"version":${LOG_VERSION},"log":[null]}`, `{"version":${LOG_VERSION},"log":[{"t":"toString"}]}`, '{"version":0,"log":[]}']) expect(readLog(bad)).toEqual([]);
});
