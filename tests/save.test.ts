import { expect, test } from 'vitest';
import { emptyProgress } from '../src/core/progress.ts';
import { act, newRun } from '../src/core/run.ts';
import { createStore, type KeyValue } from '../src/platform/save.ts';

const fake = (): KeyValue & { map: Map<string, string> } => {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
};

test('途中経過とレリックを保存して読み直せる', () => {
  const s = fake();
  const run = newRun(3, ['fang1']);
  act(run, { type: 'useGear', gearId: 1, targetId: 0 });
  const a = createStore(() => s);
  a.saveRun(run);
  a.saveProgress({ owned: ['fang1'], equipped: ['fang1'], plays: 2, wins: 1 });
  const b = createStore(() => s);
  expect(b.loadRun()).toEqual(run);
  expect(b.loadProgress()).toEqual({ owned: ['fang1'], equipped: ['fang1'], plays: 2, wins: 1 });
  b.saveRun(null);
  expect(b.loadRun()).toBeNull();
});

test.each(['{', 'null', '{"version":0,"run":{}}', '{"version":1,"run":{"phase":"battle"}}'])(
  '読めない途中経過 %s は捨て、レリックは残す',
  (bad) => {
    const s = fake();
    const store = createStore(() => s);
    store.saveProgress({ owned: ['mix3'], equipped: [], plays: 1, wins: 0 });
    s.map.set('plain-pot/run', bad);
    expect(store.loadRun()).toBeNull();
    expect(store.loadProgress().owned).toEqual(['mix3']);
  },
);

test('持っていないレリックや知らないレリックは装備から外す', () => {
  const s = fake();
  s.map.set('plain-pot/progress', JSON.stringify({ owned: ['fang1', 'zzz'], equipped: ['core1', 'fang1'], plays: 'x' }));
  expect(createStore(() => s).loadProgress()).toEqual({ owned: ['fang1'], equipped: ['fang1'], plays: 0, wins: 0 });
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
