import { expect, test } from 'vitest';
import { planOf, redPart, startBattle } from '../src/core/battle.ts';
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

test('回復で埋まって、体力の帯に赤い所が出ない時は、赤い所の説明も出さない', () => {
  const run = newRun(5, []);
  startBattle(run, ['wolf']);
  const hero = run.heroes[0]!;
  hero.hp = 20;
  run.gear.push({ id: 99, k: 'tonic', d: 3, max: 3, up: 0, lv: 0 });
  const loss = (id: number) => redPart(run, planOf(run, id, run.battle!.enemies[0]!.id)!.run).loss;
  const sword = run.gear.find((g) => g.k === 'sword')!.id;
  expect(tipFor(seen('choose'), run, loss(sword))).toBe('red');
  expect(loss(99)).toBe(0);
  expect(tipFor(seen('choose'), run, loss(99))).toBe(null);
  // 赤い所は、今の体力より多くならない
  hero.hp = 1;
  expect(redPart(run)).toEqual({ left: 0, loss: 1 });
});

test('一度でも煮会を終えた人の前の保存では、初回の説明が出ない', () => {
  const { tips: _, ...old } = { ...emptyProgress(), plays: 1 };
  const p = readProgress(JSON.stringify(old));
  expect(p.tips).toEqual([]);
  expect(tipFor(p, newRun(5, []))).toBe(null);
  // 見た物は残り、知らない名前は除く
  expect(readProgress(JSON.stringify({ ...emptyProgress(), tips: [...TIP_IDS, 'x', 'red'] })).tips).toEqual([...TIP_IDS]);
});
