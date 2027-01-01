import { expect, test } from 'vitest';
import { DEFAULT_TUNE } from '../src/core/data/tune.ts';
import { emptyProgress, emptyCourse, type Progress } from '../src/core/progress.ts';
import { act, newRun } from '../src/core/run.ts';
import { createStore, readProgress, type KeyValue } from '../src/platform/save.ts';

const fake = (): KeyValue & { map: Map<string, string> } => {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
};

test('途中経過と煮物を保存して読み直せる', () => {
  const s = fake();
  const run = newRun(3, ['fang1']);
  act(run, { type: 'useGear', gearId: 1, targetId: 0 });
  const a = createStore(() => s);
  a.saveRun(run);
  const p: Progress = {
    codex: ['mix1', 'fang1'],
    plays: 2,
    wins: 1,
    best: 1,
    titles: ['bare'],
    title: 'bare',
    records: [],
    toldExtra: true,
    course: { styleOn: false, bonusHp: 2, titled: [], counts: { fang1: 2 }, ended: false, stews: [{ win: true, fight: 7, turns: 30, relic: 'fang1' }], owned: ['fang1'], equipped: ['fang1'], style: 'guard', offer: ['guard', 'fist', 'last'], lost: 3, chest: [], custom: null },
  };
  a.saveProgress(p);
  const b = createStore(() => s);
  expect(b.loadRun()).toEqual(run);
  expect(b.loadProgress()).toEqual(p);
  b.saveRun(null);
  expect(b.loadRun()).toBeNull();
});

test.each(['{', 'null', '{"version":0,"run":{}}', '{"version":5,"run":{"phase":"battle"}}'])(
  '読めない途中経過 %s は捨て、図鑑は残す',
  (bad) => {
    const s = fake();
    const store = createStore(() => s);
    store.saveProgress({ ...emptyProgress(), codex: ['mix3'] });
    s.map.set('plain-pot/run', bad);
    expect(store.loadRun()).toBeNull();
    expect(store.loadProgress().codex).toEqual(['mix3']);
  },
);

test('持っていない煮物や知らない煮物は装備から外す', () => {
  const s = fake();
  const course = { stews: 'x', owned: ['fang1', 'zzz'], equipped: ['core1', 'fang1'] };
  s.map.set('plain-pot/progress', JSON.stringify({ plays: 'x', course }));
  expect(createStore(() => s).loadProgress()).toEqual({
    ...emptyProgress(),
    codex: ['fang1'],
    course: { ...emptyCourse(), owned: ['fang1'], equipped: ['fang1'], counts: { fang1: 1 } },
  });
});

test('重ねた数だけ枠を使う前の途中のコースは、付けていた煮物の残りも付ける', () => {
  const stews = Array.from({ length: 3 }, () => ({ win: true, fight: 7, turns: 1, relic: 'fang1' }));
  const course = { stews, owned: ['fang1', 'mix1'], equipped: ['fang1'], counts: { fang1: 3, mix1: 1 }, style: 'guard' };
  const read = (c: object) => readProgress(JSON.stringify({ course: c })).course.equipped;
  expect(read(course)).toEqual(['fang1', 'fang1', 'fang1']);
  // 今の形では、自分で一部だけ付けた物を変えない
  expect(read({ ...course, styleOn: true })).toEqual(['fang1']);
});

test('以前の形の記録は、煮物を図鑑に移す', () => {
  const s = fake();
  s.map.set('plain-pot/progress', JSON.stringify({ owned: ['fang1'], stew: { owned: ['mix2'] }, plays: 4, wins: 3 }));
  expect(createStore(() => s).loadProgress()).toEqual({ ...emptyProgress(), codex: ['fang1', 'mix2'], plays: 4, wins: 3 });
});

test('デバッグの数値を保存して読み直せる', () => {
  const s = fake();
  const store = createStore(() => s);
  expect(store.loadTune()).toBeNull();
  store.saveTune({ ...DEFAULT_TUNE, fights: 3 });
  expect(store.loadTune()!.fights).toBe(3);
  s.map.set('plain-pot/debug-tune', '{');
  expect(store.loadTune()).toBeNull();
});

test('保存できない環境でも遊べる', () => {
  const store = createStore(() => {
    throw new Error('blocked');
  });
  expect(store.loadProgress()).toEqual(emptyProgress());
  const run = newRun(1, []);
  store.saveRun(run);
  expect(store.loadRun()).toEqual(run);
  expect(store.ok).toBe(false);
});
