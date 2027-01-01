import { expect, test } from 'vitest';
import { emptyProgress } from '../src/core/progress.ts';
import { newRun } from '../src/core/run.ts';
import { tipFor, TIP_IDS, type TipId } from '../src/core/tips.ts';
import { readProgress } from '../src/platform/save.ts';

const seen = (...tips: TipId[]) => ({ plays: 0, tips });

test('初回の説明は、場面に合わせて1つずつ、1回だけ出る', () => {
  const run = newRun(5, []);
  expect(tipFor(seen(), run)).toBe('choose');
  expect(tipFor(seen('choose'), run)).toBe(null);
  // 装備を選んだ時。受ける分がなければ、赤い所もない
  expect(tipFor(seen('choose'), run, 3)).toBe('red');
  expect(tipFor(seen(), run, 0)).toBe(null);
  expect(tipFor(seen('choose', 'red'), run, 3)).toBe(null);
  // 素手だけを使った後は、耐久が減っていない
  run.stats.uses = 1;
  expect(tipFor(seen('choose'), run)).toBe(null);
  run.gear[0]!.d--;
  expect(tipFor(seen('choose'), run)).toBe('wear');
  for (const phase of ['camp', 'pot'] as const) {
    run.phase = phase;
    expect(tipFor(seen(), run)).toBe(phase);
    expect(tipFor(seen(phase), run)).toBe(null);
  }
  run.phase = 'road';
  expect(tipFor(seen(), run)).toBe(null);
});

test('一度でも煮会を終えた人の前の保存では、初回の説明が出ない', () => {
  const { tips: _, ...old } = { ...emptyProgress(), plays: 1 };
  const p = readProgress(JSON.stringify(old));
  expect(p.tips).toEqual([]);
  expect(tipFor(p, newRun(5, []))).toBe(null);
  // 見た物は残り、知らない名前は除く
  expect(readProgress(JSON.stringify({ ...emptyProgress(), tips: [...TIP_IDS, 'x', 'red'] })).tips).toEqual([...TIP_IDS]);
});
