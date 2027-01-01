/** コースの進行：初期煮物、煮込む量、休んで回復、引き継ぎ */
import { describe, expect, test } from 'vitest';
import { STYLE_IDS } from '../src/core/data/styles.ts';
import { DEFAULT_TUNE } from '../src/core/data/tune.ts';
import { carried, carryCount, chooseStyle, emptyCourse, emptyProgress, missingAfterRest, offerStyles, settle } from '../src/core/progress.ts';
import { newRun } from '../src/core/run.ts';
import { createStore, type KeyValue } from '../src/platform/save.ts';
import { camp } from './helpers.ts';

test('初期煮物の候補は、6種から違う3つ。同じシードなら同じ', () => {
  const seen = new Set<string>();
  for (let s = 0; s < 100; s++) {
    const o = offerStyles(s);
    expect(new Set(o).size).toBe(3);
    expect(offerStyles(s)).toEqual(o);
    for (const x of o) seen.add(x);
  }
  expect(seen.size).toBe(STYLE_IDS.length);
});

test('初期煮物は、候補から1回だけ選べる', () => {
  const c = { ...emptyCourse(), offer: offerStyles(1) };
  expect(chooseStyle(c, STYLE_IDS.find((s) => !c.offer.includes(s))!)).toBe(false);
  expect(chooseStyle(c, c.offer[0]!)).toBe(true);
  expect(chooseStyle(c, c.offer[1]!)).toBe(false);
});

describe('煮込む', () => {
  test('入れる素材を減らすと、下の煮物になる。入れなかった分は消える', () => {
    const p = emptyProgress();
    const r = Object.assign(camp({ core: 8 }), { win: true });
    expect(settle(p, r, { fang: 0, hide: 0, core: 2 })).toMatchObject({ relic: { id: 'core1' }, mats: { core: 2 } });
  });

  test('持っている数より多くは入らない。負けた時は半分から選ぶ', () => {
    const p = emptyProgress();
    expect(settle(p, camp({ core: 8 }), { fang: 5, hide: 0, core: 99 })).toMatchObject({ mats: { fang: 0, hide: 0, core: 4 }, relic: { id: 'core2' } });
  });

  test('何も入れなければ、煮物は出ない', () => {
    const p = emptyProgress();
    expect(settle(p, camp({ core: 8 }), { fang: 0, hide: 0, core: 0 }).relic).toBeNull();
  });
});

describe('次の煮', () => {
  test('減った分の80%が戻る。負けた後は0から数える', () => {
    expect(missingAfterRest(20, DEFAULT_TUNE)).toBe(4);
    // 最大44で力尽きたら、35から
    expect(44 - missingAfterRest(44, DEFAULT_TUNE)).toBe(35);
    const r = newRun(1, [], DEFAULT_TUNE, 2, { missing: 9 });
    expect(r.heroes[0]).toMatchObject({ hp: 35, max: 44 });
  });

  test('引き継ぐ数は、煮会1の後が1個、煮会2の後が2個', () => {
    const p = emptyProgress();
    const r = camp({});
    r.gear[0]!.d = 1;
    r.heroes[0]!.hp = 20;
    settle(p, r);
    expect([carryCount(p.course, DEFAULT_TUNE), p.course.lost]).toEqual([1, 24]);
    const pick = carried(p.course, DEFAULT_TUNE, [1, 2, 3]);
    expect(pick.map((g) => [g.k, g.d])).toEqual([['sword', 1]]);
    const next = newRun(2, [], DEFAULT_TUNE, 2, { carried: pick });
    expect(next.gear.map((g) => g.k)).toEqual(['sword', 'sword', 'shield', 'wand', 'sword']);
    expect(new Set(next.gear.map((g) => g.id)).size).toBe(5);
    expect(next.gear.at(-1)!.d).toBe(1);
    settle(p, next);
    expect(carryCount(p.course, DEFAULT_TUNE)).toBe(2);
    settle(p, camp({}));
    expect(carryCount(p.course, DEFAULT_TUNE)).toBe(0);
  });

  test('拳の初期煮物は枠が5つなので、超えない', () => {
    const c = { ...emptyCourse(), style: 'fist' as const, stews: [], chest: camp({}).gear };
    c.stews.push({ win: true, fight: 7, turns: 1, relic: null } as never, { win: true, fight: 7, turns: 1, relic: null } as never);
    expect(carryCount(c, DEFAULT_TUNE)).toBe(2);
    expect(carryCount(c, { ...DEFAULT_TUNE, carry: [1, 9] })).toBe(2);
  });
});

test('煮込む前に閉じても、続きから始められる', () => {
  const map = new Map<string, string>();
  const s: KeyValue = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) };
  const run = newRun(3, [], DEFAULT_TUNE, 1, { style: 'blood' });
  run.phase = 'pot';
  run.win = true;
  createStore(() => s).saveRun(run);
  expect(createStore(() => s).loadRun()).toEqual(run);
});

test('コースの初期煮物、候補、引き継ぎ候補を保存して読み直せる', () => {
  const map = new Map<string, string>();
  const s: KeyValue = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) };
  const p = emptyProgress();
  p.course = { ...emptyCourse(), style: 'smith', offer: ['smith', 'fist', 'last'], lost: 7, chest: camp({}).gear };
  createStore(() => s).saveProgress(p);
  expect(createStore(() => s).loadProgress()).toEqual(p);
});
