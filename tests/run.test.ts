import { expect, test } from 'vitest';
import { LEVELS } from '../src/core/data/levels.ts';
import { act, newRun } from '../src/core/run.ts';
import type { Run } from '../src/core/types.ts';

function autoplay(seed: number): { run: Run; log: string } {
  const run = newRun(seed, ['mix2']);
  const log: unknown[] = [];
  while (run.phase !== 'pot') {
    if (run.phase === 'camp') {
      log.push(act(run, { type: 'craft', a: 'fang', b: 'core', replaceId: run.gear[0]!.id }), act(run, { type: 'leaveCamp' }));
    } else {
      const g = run.gear.find((x) => x.d > 0);
      log.push(act(run, { type: 'useGear', gearId: g?.id ?? 0, targetId: 0 }));
    }
  }
  return { run, log: JSON.stringify(log) };
}

test('同じシードと同じ行動なら、同じ結果になる', () => {
  for (let s = 1; s <= 50; s++) expect(autoplay(s)).toEqual(autoplay(s));
  expect(autoplay(1).log).not.toBe(autoplay(2).log);
});

test('保存して読み直しても、続きが変わらない', () => {
  const a = newRun(9, []);
  act(a, { type: 'useGear', gearId: 1, targetId: 0 });
  const b = JSON.parse(JSON.stringify(a)) as Run;
  const next = { type: 'useGear', gearId: 0, targetId: 0 } as const;
  expect(act(b, next)).toEqual(act(a, next));
  expect(b).toEqual(a);
});

test('5戦の並びは、各段の候補から選ばれる', () => {
  for (let s = 1; s <= 50; s++) newRun(s, []).path.forEach((g, i) => expect(LEVELS[i]).toContainEqual(g));
});

test('できない行動では、何も変わらない', () => {
  const r = newRun(1, []);
  const before = JSON.stringify(r);
  expect(act(r, { type: 'leaveCamp' })).toBeNull();
  expect(act(r, { type: 'craft', a: 'fang', b: 'core' })).toBeNull();
  expect(act(r, { type: 'useGear', gearId: 99, targetId: 0 })).toBeNull();
  expect(JSON.stringify(r)).toBe(before);
});
