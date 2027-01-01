/** 合成、初期煮物、装備を手放した時の回復 */
import { describe, expect, test } from 'vitest';
import { GEAR_IDS, GEAR_MATS, REFORGE } from '../src/core/data/gear.ts';
import { STYLE_GEAR, STYLE_IDS, type StyleId } from '../src/core/data/styles.ts';
import { DEFAULT_TUNE } from '../src/core/data/tune.ts';
import { moreMats } from '../src/core/log.ts';
import { act, newRun } from '../src/core/run.ts';
import { gearNumbers, slotsOf } from '../src/core/style.ts';
import type { MatId } from '../src/core/types.ts';
import { PLAIN, camp, give, use } from './helpers.ts';

const forges = Object.entries(REFORGE).flatMap(([from, to]) => Object.entries(to).map(([mat, k]) => [from, mat as MatId, k] as const));
const styled = (style: StyleId, mats: Partial<Record<MatId, number>> = {}) => {
  const r = newRun(1, [], PLAIN, 1, { style });
  r.phase = 'camp';
  r.mats = { fang: 0, hide: 0, core: 0, ...mats };
  return r;
};

describe('合成する', () => {
  test('9種ある', () => expect(forges).toHaveLength(9));

  test.each(forges)('%s に %s を2つで %s', (from, mat, k) => {
    const r = camp({ [mat]: 2 });
    const id = give(r, from as 'sword', 1);
    expect(GEAR_MATS[from as 'sword']).not.toContain(mat);
    r.gear = r.gear.filter((g) => g.id === id);
    expect(act(r, { type: 'reforge', mat, gearId: id })).toEqual([{ type: 'reforged', gearId: id, k }]);
    const max = DEFAULT_TUNE.gear[k].d;
    expect(r.gear[0]).toMatchObject({ k, d: max, max });
    expect([r.mats[mat], r.stats.reforge]).toEqual([0, 1]);
    // 使った素材でも鍛錬できる。もう一度は合成できない
    expect(GEAR_MATS[k]).toContain(mat);
    expect(REFORGE[k]).toBeUndefined();
  });

  test('合う素材や、足りない素材では合成できない', () => {
    const r = camp({ fang: 2, core: 1 });
    const id = r.gear[0]!.id;
    expect(act(r, { type: 'reforge', mat: 'fang', gearId: id })).toBeNull();
    expect(act(r, { type: 'reforge', mat: 'core', gearId: id })).toBeNull();
    expect(r.mats).toEqual({ fang: 2, hide: 0, core: 1 });
  });

  test('鍛錬で増やした最大耐久は残る', () => {
    const r = camp({ fang: 2, hide: 2 });
    const g = r.gear[0]!;
    g.d = 0;
    act(r, { type: 'repair', mat: 'fang', gearId: g.id });
    act(r, { type: 'reforge', mat: 'hide', gearId: g.id });
    expect(g).toMatchObject({ k: 'leather', d: 7, max: 7, up: 1 });
  });

  test('心臓炉なら素材1つ', () => {
    const r = camp({ core: 1 }, ['core3']);
    expect(act(r, { type: 'reforge', mat: 'core', gearId: r.gear[0]!.id })).toBeTruthy();
    expect(r.mats.core).toBe(0);
  });
});

describe('初期煮物', () => {
  test.each(STYLE_IDS)('%s：最初の装備が変わり、枠に収まる', (style) => {
    const r = newRun(1, [], PLAIN, 1, { style });
    expect(r.gear.map((g) => g.k)).toEqual(STYLE_GEAR[style]);
    expect(r.gear.length).toBeLessThan(slotsOf(PLAIN, style));
  });

  test('盾：守り+2と、戦の始めのトゲ2', () => {
    const r = newRun(1, [], PLAIN, 1, { style: 'guard' });
    expect(r.heroes[0]!.thorns).toBe(2);
    expect(gearNumbers(r.tune, r.style, 'shield').block).toBe(10);
    expect(gearNumbers(r.tune, r.style, 'sword').block).toBe(0);
    expect(use(r, 'shield').find((e) => e.type === 'block')).toMatchObject({ amount: 10 });
  });

  test('血：装備で攻撃すると回復。最大体力が減る', () => {
    const r = newRun(1, [], PLAIN, 1, { style: 'blood' });
    const h = r.heroes[0]!;
    expect(h.max).toBe(34);
    h.hp = 20;
    expect(use(r, 'sword')).toContainEqual({ type: 'heal', amount: 2, hp: 22 });
    expect(use(r, 'fist').some((e) => e.type === 'heal')).toBe(false);
  });

  test('杖：全体への攻撃+2', () => expect(gearNumbers(PLAIN, 'staff', 'wand').all).toBe(6));

  test('鍛冶：鍛錬と合成のたびに、最大耐久がさらに+1', () => {
    const r = styled('smith', { fang: 2, hide: 2 });
    const g = r.gear[0]!;
    g.d = 1;
    act(r, { type: 'repair', mat: 'fang', gearId: g.id });
    expect(g.max).toBe(5);
    act(r, { type: 'reforge', mat: 'hide', gearId: g.id });
    expect(g.max).toBe(9);
  });

  test('拳：素手+4、枠は5つ', () => {
    expect(gearNumbers(PLAIN, 'fist', 'fist').atk).toBe(7);
    const r = styled('fist', { fang: 3, core: 3 });
    for (let i = 0; i < 2; i++) act(r, { type: 'craft', a: 'fang', b: 'core' });
    expect(r.gear).toHaveLength(5);
    expect(act(r, { type: 'craft', a: 'fang', b: 'core' })).toBeNull();
  });

  test('散り際：壊れる一振りだけ2倍', () => {
    const r = newRun(1, [], PLAIN, 1, { style: 'last' });
    r.gear[0]!.d = 2;
    const hp = () => r.battle!.enemies[0]!.hp;
    r.battle!.enemies[0]!.hp = r.battle!.enemies[0]!.max = 99;
    r.heroes[0]!.hp = 999;
    use(r, 'sword');
    expect(hp()).toBe(93);
    r.battle!.enemies[0]!.guard = 0;
    use(r, 'sword');
    expect(hp()).toBe(81);
  });
});

describe('装備を手放すと回復', () => {
  const on = () => {
    const r = camp({ fang: 1, core: 1 });
    r.tune.discardHeal = 1;
    r.heroes[0]!.hp = 30;
    return r;
  };

  test('捨てると、残りの耐久+1', () => {
    const r = on();
    r.gear[0]!.d = 3;
    r.gear[1]!.d = 0;
    expect(act(r, { type: 'discard', gearId: r.gear[0]!.id })).toContainEqual({ type: 'heal', amount: 4, hp: 34 });
    act(r, { type: 'discard', gearId: r.gear[0]!.id });
    expect(r.heroes[0]!.hp).toBe(35);
  });

  test('入れ替えでも回復する。最大体力は超えない', () => {
    const r = on();
    give(r, 'spike');
    give(r, 'spike');
    r.heroes[0]!.hp = 43;
    act(r, { type: 'craft', a: 'fang', b: 'core', replaceId: r.gear[0]!.id });
    expect(r.heroes[0]!.hp).toBe(44);
  });

  test('切ると回復しない', () => {
    const r = on();
    r.tune.discardHeal = 0;
    act(r, { type: 'discard', gearId: r.gear[0]!.id });
    expect(r.heroes[0]!.hp).toBe(30);
  });
});

test('どの装備にも、鍛錬できる素材がある（素手を除く）', () => {
  for (const k of GEAR_IDS) expect(GEAR_MATS[k].length > 0, k).toBe(k !== 'fist');
});

test('ごった煮で増えた耐久は、合成しても残る', () => {
  const r = camp({ core: 2 }, ['mix1']);
  act(r, { type: 'reforge', mat: 'core', gearId: r.gear[0]!.id });
  expect(r.gear[0]).toMatchObject({ k: 'flint', d: 4, max: 4 });
});

test('鍛え直しの演出には、減った素材を全部出す。変わり種と素材が1つずつでも2つ', () => {
  const r = camp({ core: 1 });
  r.fine.core = { sharp: 1 };
  const before = structuredClone({ mats: r.mats, fine: r.fine });
  act(r, { type: 'reforge', mat: 'core', gearId: r.gear[0]!.id, traits: ['sharp'] });
  expect(moreMats(r, before)).toEqual([{ mat: 'core', n: 1 }, { mat: 'core', trait: 'sharp', n: 1 }]);
});
