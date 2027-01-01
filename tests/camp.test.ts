import { describe, expect, test } from 'vitest';
import { potMats, relicOf } from '../src/core/cauldron.ts';
import { RELIC_IDS } from '../src/core/data/relics.ts';
import { DEFAULT_TUNE } from '../src/core/data/tune.ts';
import { emptyProgress, emptyCourse, gainRelic, stewNo, settle, courseDone, toggleRelic } from '../src/core/progress.ts';
import { act, newRun } from '../src/core/run.ts';
import { camp, give } from './helpers.ts';

describe('修繕', () => {
  test('同じ素材2つで全回復し、最大耐久+1', () => {
    const r = camp({ fang: 2 });
    const g = r.gear[0]!;
    g.d = 0;
    expect(act(r, { type: 'repair', mat: 'fang', gearId: g.id })).toBeTruthy();
    expect([g.d, g.max, r.mats.fang]).toEqual([4, 4, 0]);
  });

  test('合わない素材、足りない素材、減っていない装備では鍛錬できない', () => {
    const r = camp({ fang: 1, core: 2 });
    const g = r.gear[0]!;
    expect(act(r, { type: 'repair', mat: 'fang', gearId: g.id })).toBeNull();
    g.d = 1;
    expect(act(r, { type: 'repair', mat: 'fang', gearId: g.id })).toBeNull();
    expect(act(r, { type: 'repair', mat: 'core', gearId: g.id })).toBeNull();
    expect(r.mats).toEqual({ fang: 1, hide: 0, core: 2 });
  });
});

describe('生成', () => {
  test.each([
    ['fang', 'hide', 'spike'],
    ['core', 'fang', 'flame'],
    ['hide', 'core', 'tonic'],
  ] as const)('%s と %s で %s', (a, b, k) => {
    const r = camp({ [a]: 1, [b]: 1 });
    act(r, { type: 'craft', a, b });
    expect(r.gear.at(-1)).toMatchObject({ k, d: 3, max: 3 });
    expect(r.mats).toEqual({ fang: 0, hide: 0, core: 0 });
  });

  test('6枠が埋まったら、上書きする装備が必要', () => {
    const r = camp({ fang: 1, core: 1 });
    give(r, 'spike', 0);
    give(r, 'spike');
    expect(act(r, { type: 'craft', a: 'fang', b: 'core' })).toBeNull();
    expect(r.mats.fang).toBe(1);
    const old = r.gear[4]!.id;
    act(r, { type: 'craft', a: 'fang', b: 'core', replaceId: old });
    expect(r.gear).toHaveLength(6);
    expect(r.gear[4]!.k).toBe('flame');
    expect(r.gear.some((g) => g.id === old)).toBe(false);
  });
});

describe('大釜', () => {
  test.each([
    [1, 0, 0, 'fang1'],
    [0, 3, 0, 'hide1'],
    [0, 1, 3, 'core2'],
    [4, 2, 0, 'fang2'],
    [2, 2, 0, 'mix2'],
    [5, 1, 1, 'fang3'],
    [3, 3, 3, 'mix3'],
  ])('牙%i 皮%i 核%i → %s', (fang, hide, core, id) => {
    expect(relicOf({ fang, hide, core }, DEFAULT_TUNE)?.id).toBe(id);
  });

  test('負けると種類ごとに半分（切り上げ）。素材がなければ何も出ない', () => {
    const r = camp({ fang: 3, core: 1 });
    expect(potMats(r)).toEqual({ fang: 2, hide: 0, core: 1 });
    expect(relicOf(camp({}).mats, DEFAULT_TUNE)).toBeNull();
  });

  test('新しい煮物は枠が空いていれば装備する。枠が埋まっていれば装備できない', () => {
    const p = emptyProgress();
    const s = p.course;
    s.style = 'guard';
    for (const id of ['fang1', 'hide1', 'core1', 'core2'] as const) gainRelic(p, id);
    expect(s.owned).toEqual(['fang1', 'hide1', 'core1', 'core2']);
    expect(s.equipped).toEqual(['fang1', 'hide1', 'core1']);
    expect(toggleRelic(s, 'core2')).toBe(false);
    expect(toggleRelic(s, 'hide1')).toBe(true);
    expect(toggleRelic(s, 'core2')).toBe(true);
    expect(toggleRelic(s, 'mix3')).toBe(false);
  });
});

describe('煮', () => {
  const won = (mats: Parameters<typeof camp>[0]) => Object.assign(camp(mats), { win: true });

  test('負けても次の周へ進み、半分の素材で煮物ができる', () => {
    const p = emptyProgress();
    // 核9個は半分の5個になり★2
    expect(settle(p, camp({ core: 9 }))).toMatchObject({ win: false, stew: 1, last: false, isNew: true, firstSeen: true, relic: { id: 'core2' } });
    expect([stewNo(p.course), courseDone(p.course)]).toEqual([2, false]);
    expect(settle(p, camp({ core: 9 }))).toMatchObject({ stew: 2, isNew: false, firstSeen: false });
    expect(p.course.owned).toEqual(['core2']);
  });

  test('3周目に負けたら何も作らずに終わる', () => {
    const p = emptyProgress();
    settle(p, won({ fang: 1 }));
    settle(p, won({ hide: 1 }));
    expect(settle(p, camp({ core: 9 }))).toMatchObject({ stew: 3, last: true, relic: null });
    expect(courseDone(p.course)).toBe(true);
    expect(p.codex).toEqual(['fang1', 'hide1']);
    expect(p.course.stews.map((h) => h.win)).toEqual([true, true, false]);
  });

  test('3周目に勝った煮物も図鑑に載る。新しい煮では図鑑だけが残る', () => {
    const p = emptyProgress();
    for (const m of [{ fang: 1 }, { hide: 1 }, { core: 1 }]) settle(p, won(m));
    p.course = emptyCourse();
    expect(p.codex).toEqual(['fang1', 'hide1', 'core1']);
    expect([stewNo(p.course), p.course.owned, p.plays, p.wins]).toEqual([1, [], 3, 3]);
    expect(settle(p, won({ fang: 1 }))).toMatchObject({ isNew: true, firstSeen: false });
  });
});

describe('装備の編集', () => {
  test('捨てると枠が空き、素材は増えない', () => {
    const r = camp({});
    const id = r.gear[1]!.id;
    expect(act(r, { type: 'discard', gearId: id })).toEqual([{ type: 'discarded', gearId: id }]);
    expect(r.gear.map((g) => g.k)).toEqual(['sword', 'shield', 'wand']);
    expect(r.mats).toEqual({ fang: 0, hide: 0, core: 0 });
    expect(act(r, { type: 'discard', gearId: id })).toBeNull();
  });

  test('隣と入れ替える。端より先へは動かせない', () => {
    const r = camp({});
    const id = r.gear[3]!.id;
    expect(act(r, { type: 'moveGear', gearId: id, by: 1 })).toBeNull();
    act(r, { type: 'moveGear', gearId: id, by: -1 });
    expect(r.gear.map((g) => g.k)).toEqual(['sword', 'sword', 'wand', 'shield']);
    expect(act(r, { type: 'moveGear', gearId: r.gear[0]!.id, by: -1 })).toBeNull();
  });

  test('戦闘中は編集できない', () => {
    const r = newRun(1, []);
    expect(act(r, { type: 'discard', gearId: 1 })).toBeNull();
    expect(act(r, { type: 'moveGear', gearId: 1, by: 1 })).toBeNull();
  });
});

describe('狩りの始まりと小釜を変える煮物', () => {
  test('12種ある', () => expect(new Set(RELIC_IDS).size).toBe(12));
  test('皮1：最大体力+6', () => expect(newRun(1, ['hide1']).heroes[0]).toMatchObject({ hp: 50, max: 50 }));
  test('皮2：牙、皮、核を1つずつ', () => expect(newRun(1, ['hide2']).mats).toEqual({ fang: 1, hide: 1, core: 1 }));
  test('核1：核を2つ', () => expect(newRun(1, ['core1']).mats.core).toBe(2));
  test('混1：最初の装備の耐久+1', () => expect(newRun(1, ['mix1']).gear.every((g) => g.d === 4 && g.max === 4)).toBe(true));
  test('核2：作成する装備の耐久5', () => {
    const r = camp({ fang: 1, core: 1 }, ['core2']);
    act(r, { type: 'craft', a: 'fang', b: 'core' });
    expect(r.gear.at(-1)!.max).toBe(5);
  });
  test('核3：素材1つで鍛錬できる', () => {
    const r = camp({ fang: 1 }, ['core3']);
    r.gear[0]!.d = 1;
    expect(act(r, { type: 'repair', mat: 'fang', gearId: r.gear[0]!.id })).toBeTruthy();
    expect(r.mats.fang).toBe(0);
  });
});
