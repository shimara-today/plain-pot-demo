/** 壺、煮汁、煮物の付け替えと落とし物、カスタムゲーム（無限煮会で足した物） */
import { describe, expect, test } from 'vitest';
import { planOf, startBattle } from '../src/core/battle.ts';
import { makeGear } from '../src/core/camp.ts';
import { emptyCourse, emptyProgress, collect, gainRelic, settle, syncRelics, toggleRelic } from '../src/core/progress.ts';
import { act, newRun } from '../src/core/run.ts';
import type { Gear, Run } from '../src/core/types.ts';
import { createStore, type KeyValue } from '../src/platform/save.ts';
import { battle, camp, give, PLAIN, use } from './helpers.ts';

const item = (id: number, k: Gear['k'], d = 3): Gear => ({ id, k, d, max: 3, up: 0, lv: 0 });
/** 壺を1つだけ持つ戦い */
function jarred(k: 'keepJar' | 'oddJar', inside: Gear[], d = 4): Run {
  const r = battle([['dragon', 0]], [], PLAIN, 4);
  r.gear = [{ id: 50, k, d, max: 4, up: 0, lv: 0, inside }];
  return r;
}

describe('壺', () => {
  test('癒しの壺と皮2つで保存の壺。無限煮会だけで、1つしか持てない', () => {
    const make = (stew: number) => {
      const r = camp({ hide: 4 }, [], PLAIN, stew);
      const a = give(r, 'tonic');
      const b = give(r, 'tonic');
      return [act(r, { type: 'reforge', mat: 'hide', gearId: a }), act(r, { type: 'reforge', mat: 'hide', gearId: b }), r] as const;
    };
    expect(make(3)[0]).toBeNull();
    const [first, second, r] = make(4);
    expect([!!first, second]).toEqual([true, null]);
    expect(r.gear[4]).toMatchObject({ k: 'keepJar', d: 4, lv: 0, inside: [] });
  });

  test('装備を3つまで入れられる。壺は壺に入らない', () => {
    const r = camp({}, [], PLAIN, 4);
    r.gear.push({ ...item(50, 'keepJar'), inside: [] }, { ...item(51, 'oddJar'), inside: [] });
    expect(act(r, { type: 'stuff', jarId: 50, gearId: 51 })).toBeNull();
    for (let i = 0; i < 3; i++) expect(act(r, { type: 'stuff', jarId: 50, gearId: r.gear[0]!.id })).toBeTruthy();
    expect(act(r, { type: 'stuff', jarId: 50, gearId: r.gear[0]!.id })).toBeNull();
    expect(r.gear[1]!.inside).toHaveLength(3);
  });

  test('保存の壺は2つ同時に使える。壺の耐久は使った数だけ減り、使い切った中身は消える', () => {
    const r = jarred('keepJar', [item(1, 'sword', 1), item(2, 'shield')]);
    const events = act(r, { type: 'useGear', gearId: 50, targetId: 0, inside: [1, 2] })!;
    expect(r.battle!.enemies[0]!.hp).toBe(39 - 6);
    expect(r.gear[0]).toMatchObject({ d: 2, inside: [{ id: 2, d: 2 }] });
    expect(events.filter((e) => e.type === 'usedUp')).toEqual([{ type: 'usedUp', jarId: 50, k: 'sword' }]);
    expect(r.battle!.turn).toBe(2);
  });

  test('不思議な壺は1つずつ。中身を選ばない、同じ物を2つ、持っていない物は使えない', () => {
    const r = jarred('oddJar', [item(1, 'sword'), item(2, 'shield')]);
    for (const inside of [[], [1, 2], [9]]) expect(act(r, { type: 'useGear', gearId: 50, targetId: 0, inside })).toBeNull();
    const k = jarred('keepJar', [item(1, 'sword')]);
    expect(act(k, { type: 'useGear', gearId: 50, targetId: 0, inside: [1, 1] })).toBeNull();
  });

  test('壊れた壺は使えず、中身は残る。鍛錬すると、また使える', () => {
    const r = jarred('keepJar', [item(1, 'sword'), item(2, 'sword')], 1);
    act(r, { type: 'useGear', gearId: 50, targetId: 0, inside: [1] });
    expect(r.gear[0]).toMatchObject({ d: 0, inside: [{ id: 1 }, { id: 2 }] });
    expect(act(r, { type: 'useGear', gearId: 50, targetId: 0, inside: [2] })).toBeNull();
    r.phase = 'camp';
    r.mats = { fang: 0, hide: 2, core: 0 };
    act(r, { type: 'repair', mat: 'hide', gearId: 50 });
    expect(r.gear[0]).toMatchObject({ d: 5, max: 5, lv: 0, inside: [{ id: 1, d: 2 }, { id: 2, d: 3 }] });
  });

  test('次の煮会へ持ち越すと壺は全回復し、中身はそのまま', () => {
    const jar = { ...item(50, 'oddJar', 0), inside: [item(1, 'sword', 1)] };
    const r = newRun(1, [], PLAIN, 5, { carried: [jar] });
    expect(r.gear[0]).toMatchObject({ k: 'oddJar', d: 3, inside: [{ k: 'sword', d: 1 }] });
    expect(jar.inside[0]!.id).toBe(1);
  });

  test('枠がいっぱいの時に拾ったら、入れ替えるか置いていく', () => {
    const r = camp({}, [], PLAIN, 4);
    r.found = true;
    const old = r.gear[1]!.id;
    act(r, { type: 'takeJar', replaceId: old });
    expect([r.found, r.gear[1]!.k, r.gear.some((g) => g.id === old)]).toEqual([false, 'oddJar', false]);
    expect(act(r, { type: 'takeJar' })).toBeNull();
  });
});

describe('煮汁', () => {
  test('次の戦の間だけ効く。1戦に1杯まで', () => {
    const r = camp({ fang: 2, hide: 1, core: 1 }, [], PLAIN, 4);
    r.path = [[], ['dragon'], ['dragon']];
    r.fight = 1;
    expect(act(r, { type: 'drink', a: 'fang', b: 'fang' })).toEqual([{ type: 'drunk', plus: { atk: 4 } }]);
    expect(act(r, { type: 'drink', a: 'hide', b: 'core' })).toBeNull();
    act(r, { type: 'leaveCamp' });
    const e = r.battle!.enemies[0]!;
    use(r, 'sword');
    expect(e.hp).toBe(39 - 10);
    e.hp = 1;
    use(r, 'sword');
    expect([r.phase, r.brew]).toEqual(['camp', null]);
  });

  test('守りと回復は毎ターン。変わり種の性質も足し、煮会が進むほど増える。煮会3までは飲めない', () => {
    const r = camp({ hide: 1 }, [], PLAIN, 5);
    r.fine.core = { thorn: 1 };
    act(r, { type: 'drink', a: 'hide', b: 'core', traitB: 'thorn' });
    expect([r.brew, r.fine.core]).toEqual([{ block: 3, heal: 3, thorns: 2 }, {}]);
    startBattle(r, ['turtle']);
    expect(r.heroes[0]).toMatchObject({ block: 3, thorns: 2 });
    r.heroes[0]!.hp = 20;
    r.battle!.enemies[0]!.step = 0;
    use(r, 'fist');
    expect(r.heroes[0]).toMatchObject({ hp: 23, block: 3 });
    expect(act(camp({ fang: 2 }, [], PLAIN, 3), { type: 'drink', a: 'fang', b: 'fang' })).toBeNull();
  });
});

test('見込みは実際の結果と同じで、元の状態を変えない', () => {
  const r = battle([['dragon', 0], ['slime', 0]], ['fang3'], PLAIN, 4);
  const before = JSON.stringify(r);
  const plan = planOf(r, r.gear[3]!.id, 0)!;
  expect(JSON.stringify(r)).toBe(before);
  act(r, { type: 'useGear', gearId: r.gear[3]!.id, targetId: 0 });
  expect(r.battle!.enemies.map((e) => e.hp)).toEqual(plan.run.battle!.enemies.map((e) => e.hp));
});

describe('煮物の枠と落とし物', () => {
  const course = (wins: number) => {
    const p = emptyProgress();
    p.course.stews = Array.from({ length: wins }, () => ({ win: true, fight: 7, turns: 1, relic: null }));
    return p;
  };

  test('強敵が落とした煮物は、枠が空いていればすぐ効く', () => {
    const p = course(3);
    for (const id of ['fang1', 'fang2', 'fang3'] as const) gainRelic(p, id);
    const r = newRun(1, p.course.equipped, { ...PLAIN, extra: { ...PLAIN.extra, relicDrop: 100, jarDrop: 100 } }, 4);
    startBattle(r, [{ k: 'boar', strong: true }]);
    r.battle!.enemies[0]!.hp = 1;
    use(r, 'fist');
    expect([r.foundRelics.length, r.gear.at(-1)!.k]).toEqual([1, 'oddJar']);
    r.foundRelics = ['hide1'];
    collect(p, r);
    expect(r.relics).toHaveLength(4);
    expect(r.heroes[0]!.max).toBe(50);
  });

  test('付け替えると途中の煮会に効く。外すと、体力は上限まで下がる', () => {
    const p = course(3);
    gainRelic(p, 'hide1');
    const r = newRun(1, ['hide1'], PLAIN, 4);
    expect(r.heroes[0]!.hp).toBe(50);
    expect(toggleRelic(p.course, 'hide1', 4)).toBe(true);
    syncRelics(p.course, r);
    expect([r.relics, r.heroes[0]!.hp, r.heroes[0]!.max]).toEqual([[], 44, 44]);
  });
});

test('カスタムゲームは、図鑑にも記録にも残らない。数値はコースと一緒に保存する', () => {
  const p = emptyProgress();
  p.course = { ...emptyCourse(), custom: { heroHp: 99 } };
  const r = newRun(1, []);
  Object.assign(r, { win: true, mats: { fang: 9, hide: 0, core: 0 } });
  expect(settle(p, r)).toMatchObject({ relic: { id: 'fang3' }, firstSeen: false });
  expect([p.codex, p.plays, p.wins, p.best, p.course.owned]).toEqual([[], 0, 0, 0, ['fang3']]);
  const map = new Map<string, string>();
  const s: KeyValue = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) };
  createStore(() => s).saveProgress(p);
  expect(createStore(() => s).loadProgress().course.custom).toEqual({ heroHp: 99 });
});

test('壺、変わり種、煮汁を持った途中経過を読み直せる', () => {
  const map = new Map<string, string>();
  const s: KeyValue = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) };
  const r = jarred('keepJar', [item(1, 'sword')]);
  r.fine.fang = { heal: 2 };
  r.brew = { atk: 4 };
  createStore(() => s).saveRun(r);
  expect(createStore(() => s).loadRun()).toEqual(r);
});

test('壺は、どこで作っても中身の入れ物を持つ', () => {
  const r = camp({}, [], PLAIN, 4);
  expect(makeGear(r, 'oddJar', true).inside).toEqual([]);
  expect(makeGear(r, 'sword', true).inside).toBeUndefined();
});
