import { describe, expect, test } from 'vitest';
import { potMats, relicOf } from '../src/core/cauldron.ts';
import { RELIC_IDS } from '../src/core/data/relics.ts';
import { emptyProgress, settle, toggleRelic } from '../src/core/progress.ts';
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

  test('合わない素材、足りない素材、減っていない装備では直せない', () => {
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
    expect(relicOf({ fang, hide, core })?.id).toBe(id);
  });

  test('負けると種類ごとに半分（切り上げ）。素材がなければ何も出ない', () => {
    const r = camp({ fang: 3, core: 1 });
    expect(potMats(r)).toEqual({ fang: 2, hide: 0, core: 1 });
    expect(relicOf(camp({}).mats)).toBeNull();
  });

  test('新しいレリックは枠が空いていれば装備する。4つ目は装備できない', () => {
    const p = emptyProgress();
    // 負けた狩りなので、核9個は半分の5個になり★2
    for (const mats of [{ fang: 1 }, { hide: 1 }, { core: 1 }, { core: 9 }]) settle(p, camp(mats));
    expect(p.owned).toEqual(['fang1', 'hide1', 'core1', 'core2']);
    expect(p.equipped).toEqual(['fang1', 'hide1', 'core1']);
    expect(settle(p, camp({ fang: 1 })).isNew).toBe(false);
    expect(toggleRelic(p, 'core2')).toBe(false);
    expect(toggleRelic(p, 'hide1')).toBe(true);
    expect(toggleRelic(p, 'core2')).toBe(true);
    expect(toggleRelic(p, 'mix3')).toBe(false);
  });
});

describe('狩りの始まりと小釜に効くレリック', () => {
  test('12種ある', () => expect(new Set(RELIC_IDS).size).toBe(12));
  test('皮1：最大体力+6', () => expect(newRun(1, ['hide1']).heroes[0]).toMatchObject({ hp: 50, max: 50 }));
  test('皮2：牙、皮、核を1つずつ', () => expect(newRun(1, ['hide2']).mats).toEqual({ fang: 1, hide: 1, core: 1 }));
  test('核1：核を2つ', () => expect(newRun(1, ['core1']).mats.core).toBe(2));
  test('混1：最初の装備の耐久+1', () => expect(newRun(1, ['mix1']).gear.every((g) => g.d === 4 && g.max === 4)).toBe(true));
  test('核2：作る装備の耐久5', () => {
    const r = camp({ fang: 1, core: 1 }, ['core2']);
    act(r, { type: 'craft', a: 'fang', b: 'core' });
    expect(r.gear.at(-1)!.max).toBe(5);
  });
  test('核3：素材1つで直せる', () => {
    const r = camp({ fang: 1 }, ['core3']);
    r.gear[0]!.d = 1;
    expect(act(r, { type: 'repair', mat: 'fang', gearId: r.gear[0]!.id })).toBeTruthy();
    expect(r.mats.fang).toBe(0);
  });
});
