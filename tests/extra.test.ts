/** 無限煮会（無限煮会4から）：段、重ね、素材の細分化、敵、行き先、コースの終わり方 */
import { describe, expect, test } from 'vitest';
import { intent, startBattle } from '../src/core/battle.ts';
import { potMats } from '../src/core/cauldron.ts';
import { ENEMIES, type EnemyId } from '../src/core/data/enemies.ts';
import { RELIC_IDS, type RelicId } from '../src/core/data/relics.ts';
import type { EventId } from '../src/core/data/road.ts';
import { DEFAULT_TUNE, type Tune } from '../src/core/data/tune.ts';
import { canExtend, courseDone, emptyCourse, emptyProgress, endCourse, gainRelic, relicsFor, settle, stewNo, toggleRelic, usedSlots } from '../src/core/progress.ts';
import { act, newRun } from '../src/core/run.ts';
import { statsOf } from '../src/core/style.ts';
import type { Gear, Mats, Run } from '../src/core/types.ts';
import { createStore, readProgress, type KeyValue } from '../src/platform/save.ts';
import { battle, camp as campAt, PLAIN, use } from './helpers.ts';

const tune = (extra: Partial<Tune['extra']> = {}): Tune => ({ ...PLAIN, extra: { ...PLAIN.extra, ...extra } });
const gear = (k: Gear['k'], lv = 0, plus?: Gear['plus']): Gear => ({ id: 1, k, d: 3, max: 3, up: 0, lv, ...(plus ? { plus } : {}) });
const hero = (r: Run) => r.heroes[0]!;

/** 無限煮会の小釜と戦い */
const camp = (mats: Partial<Mats>, relics: RelicId[] = [], t = tune(), stew = 4): Run => campAt(mats, relics, t, stew);
const fight = (foes: [EnemyId, number][], relics: RelicId[] = [], t = tune(), stew = 4): Run => battle(foes, relics, t, stew);

describe('段（Lv）', () => {
  test('煮会3までは効かない。無限煮会は1段ごとに20%増える', () => {
    const atk = (stew: number, lv: number) => statsOf(PLAIN, null, stew, gear('sword', lv)).atk;
    expect([atk(3, 3), atk(4, 0), atk(4, 1), atk(4, 2), atk(9, 5)]).toEqual([6, 6, 7, 8, 12]);
  });

  test('素手は、無限煮会が1つ進むごとに1段', () => {
    expect([3, 4, 6].map((s) => statsOf(PLAIN, null, s, null).atk)).toEqual([3, 4, 5]);
  });

  test('補正は、段を掛けた後に足す', () => {
    expect(statsOf(PLAIN, null, 4, gear('sword', 5, { atk: 3, heal: 2 }))).toMatchObject({ atk: 15, heal: 2 });
  });

  test('鍛錬と合成で1段上がる。煮会3までも数える', () => {
    const r = newRun(1, [], PLAIN);
    r.phase = 'camp';
    r.mats = { fang: 2, hide: 0, core: 2 };
    r.gear[0]!.d = 1;
    act(r, { type: 'repair', mat: 'fang', gearId: r.gear[0]!.id });
    act(r, { type: 'reforge', mat: 'core', gearId: r.gear[0]!.id });
    expect(r.gear[0]).toMatchObject({ k: 'flint', lv: 2 });
  });

  test('上出来は無限煮会の鍛錬だけ。普通の盾は別の確率', () => {
    const lv = (stew: number, i: number, t: Tune) => {
      const r = camp({ fang: 2, hide: 2 }, [], t, stew);
      r.gear[i]!.d = 1;
      const seed = r.r;
      act(r, { type: 'repair', mat: r.gear[i]!.k === 'shield' ? 'hide' : 'fang', gearId: r.gear[i]!.id });
      return [r.gear[i]!.lv, r.r === seed];
    };
    const shieldOnly = tune({ great: 0, shieldGreat: 100 });
    expect(lv(4, 0, shieldOnly)[0]).toBe(1);
    expect(lv(4, 2, shieldOnly)[0]).toBe(2);
    // 煮会3までは、乱数も使わない
    expect(lv(3, 2, shieldOnly)).toEqual([1, true]);
  });
});

describe('煮物の重ね', () => {
  const two = (id: RelicId): RelicId[] => [id, id];

  test('牙：攻撃+N、撃破の回復×N、最初の攻撃はN+1倍', () => {
    const r = fight([['dragon', 0]], [...two('fang1'), ...two('fang3')]);
    use(r, 'sword');
    expect(r.battle!.enemies[0]!.hp).toBe(39 - (6 + 2) * 3);
    const k = fight([['slime', 0], ['dragon', 1]], two('fang2'));
    hero(k).hp = 20;
    k.battle!.enemies[0]!.hp = 1;
    use(k, 'fist');
    expect(hero(k).hp).toBe(26);
  });

  test('皮：最大体力、最初の素材、受ける攻撃', () => {
    const r = fight([['wolf', 0]], [...two('hide1'), ...two('hide2'), ...two('hide3')]);
    expect(hero(r).max).toBe(56);
    expect(newRun(1, two('hide2'), tune(), 4).mats).toEqual({ fang: 2, hide: 2, core: 2 });
    expect(intent(r, r.battle!.enemies[0]!)).toEqual({ t: 'attack', v: 2 });
  });

  test('核：最初の核、作成の耐久、鍛錬の最大耐久', () => {
    expect(newRun(1, two('core1'), tune(), 4).mats.core).toBe(4);
    const r = camp({ fang: 1, core: 1 }, two('core2'));
    act(r, { type: 'craft', a: 'fang', b: 'core' });
    expect(r.gear.at(-1)!.max).toBe(6);
    const c = camp({ fang: 1 }, two('core3'));
    c.gear[0]!.d = 1;
    act(c, { type: 'repair', mat: 'fang', gearId: c.gear[0]!.id });
    expect(c.gear[0]!.max).toBe(5);
    expect(c.mats.fang).toBe(0);
  });

  test('混ざり：全部の装備の耐久、勝った時の素材、起き上がる回数', () => {
    expect(newRun(1, two('mix1'), tune(), 4).gear.map((g) => [g.d, g.max, g.up])).toEqual(Array(4).fill([5, 5, 2]));
    const w = fight([['slime', 0]], two('mix2'));
    w.battle!.enemies[0]!.hp = 1;
    use(w, 'fist');
    expect(w.loot).toHaveLength(4);
    const r = fight([['dragon', 0]], two('mix3'));
    for (let i = 0; i < 2; i++) {
      hero(r).hp = 1;
      r.battle!.enemies[0]!.step = 0;
      use(r, 'fist');
      expect([r.phase, hero(r).hp]).toEqual(['battle', 22]);
    }
    hero(r).hp = 1;
    r.battle!.enemies[0]!.step = 0;
    use(r, 'fist');
    expect(r.phase).toBe('pot');
  });

  test('同じ煮物を作るたびに数が増える。重ねて持っていくのは無限煮会だけ', () => {
    const p = emptyProgress();
    for (let i = 0; i < 3; i++) gainRelic(p, 'fang1');
    gainRelic(p, 'mix3');
    expect(p.course.equipped).toEqual(['fang1', 'mix3']);
    expect([p.course.owned, p.course.counts]).toEqual([['fang1', 'mix3'], { fang1: 3, mix3: 1 }]);
    expect(relicsFor(p.course, 3)).toEqual(['fang1', 'mix3']);
    // 煮会3に勝つと、残りも付く
    p.course.stews = Array.from({ length: 2 }, () => ({ win: true, fight: 7, turns: 1, relic: null }));
    const run = newRun(1, relicsFor(p.course, 3), DEFAULT_TUNE, 3);
    Object.assign(run, { phase: 'pot', win: true });
    settle(p, run);
    expect([...relicsFor(p.course, 4)].sort()).toEqual(['fang1', 'fang1', 'fang1', 'mix3']);
  });

  test('重ねた煮物は、数だけ枠を使う。枠が足りなければ、入る数だけ付く', () => {
    const c = emptyCourse();
    Object.assign(c, { style: 'guard', owned: ['fang1', 'hide1'], counts: { fang1: 3, hide1: 2 } });
    expect(toggleRelic(c, 'hide1', 4)).toBe(true);
    expect([usedSlots(c), c.equipped]).toEqual([3, ['hide1', 'hide1']]);
    toggleRelic(c, 'fang1', 4);
    expect([usedSlots(c), relicsFor(c, 4)]).toEqual([5, ['hide1', 'hide1', 'fang1', 'fang1']]);
    // 外す時は全部外す
    toggleRelic(c, 'hide1', 4);
    expect(c.equipped).toEqual(['fang1', 'fang1']);
    // 煮会3までは、重ねて付けられない
    const d = { ...emptyCourse(), owned: ['fang1' as const], counts: { fang1: 3 } };
    toggleRelic(d, 'fang1', 2);
    expect(d.equipped).toEqual(['fang1']);
  });

  test('付けている煮物をもう1つ拾うと、枠があれば重なる。なければ持つだけ', () => {
    const p = emptyProgress();
    Object.assign(p.course, { owned: ['fang1'], counts: { fang1: 4 }, equipped: Array(4).fill('fang1') });
    gainRelic(p, 'fang1', 4);
    gainRelic(p, 'fang1', 4);
    expect([p.course.equipped.length, p.course.counts.fang1]).toEqual([5, 6]);
  });

  test('重ねて付けた煮物は、読み直しても同じ。持っている数や枠を超えた分は捨てる', () => {
    const p = emptyProgress();
    p.course.stews = Array.from({ length: 3 }, () => ({ win: true, fight: 7, turns: 1, relic: null }));
    Object.assign(p.course, { owned: ['fang1'], counts: { fang1: 2 }, equipped: ['fang1', 'fang1'] });
    expect(readProgress(JSON.stringify(p)).course).toEqual(p.course);
    p.course.equipped.push('fang1');
    expect(readProgress(JSON.stringify(p)).course.equipped).toEqual(['fang1', 'fang1']);
  });

  test('12種とも、重ねた状態で煮会を始められる', () => {
    for (const id of RELIC_IDS) expect(newRun(1, [id, id, id], DEFAULT_TUNE, 5).phase).toBe('road');
  });
});

describe('素材の細分化', () => {
  test.each([
    ['fang', 'hide', { thorns: 1 }],
    ['fang', 'core', { all: 2 }],
    ['hide', 'core', { heal: 2 }],
  ] as const)('%s と %s の強化鍛錬は、段が上がって補正が付く', (a, b, plus) => {
    const r = camp({ [a]: 1, [b]: 1 });
    const g = r.gear[0]!;
    g.d = 1;
    expect(act(r, { type: 'mix', a, b, gearId: g.id })).toBeTruthy();
    expect([g.d, g.max, g.lv, g.plus]).toEqual([4, 4, 1, plus]);
    expect(r.mats).toEqual({ fang: 0, hide: 0, core: 0 });
  });

  test('強化鍛錬は無限煮会だけ。減っていない装備、同じ素材ではできない', () => {
    const r = camp({ fang: 2, core: 1 }, [], tune(), 3);
    r.gear[0]!.d = 1;
    expect(act(r, { type: 'mix', a: 'fang', b: 'core', gearId: r.gear[0]!.id })).toBeNull();
    const x = camp({ fang: 2, core: 1 });
    expect(act(x, { type: 'mix', a: 'fang', b: 'core', gearId: x.gear[0]!.id })).toBeNull();
    x.gear[0]!.d = 1;
    expect(act(x, { type: 'mix', a: 'fang', b: 'fang', gearId: x.gear[0]!.id })).toBeNull();
  });

  test('変わり種を使うと、その系統の補正が付く', () => {
    const r = camp({ fang: 1 });
    r.fine = { fang: { sharp: 1 }, hide: { hard: 1 }, core: { heal: 1 } };
    const g = r.gear[0]!;
    g.d = 1;
    act(r, { type: 'repair', mat: 'fang', gearId: g.id, traits: ['sharp'] });
    expect([g.plus, r.mats.fang, r.fine.fang]).toEqual([{ atk: 3 }, 0, {}]);
    act(r, { type: 'craft', a: 'hide', b: 'core', traitA: 'hard', traitB: 'heal' });
    expect(r.gear.at(-1)!.plus).toEqual({ block: 3, heal: 2 });
  });

  test('持っていない変わり種は使えない', () => {
    const r = camp({ fang: 2 });
    r.gear[0]!.d = 1;
    expect(act(r, { type: 'repair', mat: 'fang', gearId: r.gear[0]!.id, traits: ['sharp'] })).toBeNull();
    expect(r.mats.fang).toBe(2);
  });

  test('大釜では素材2つ分。負けたら半分', () => {
    const r = camp({ fang: 1 });
    r.fine.fang = { sharp: 1, heal: 1 };
    r.win = true;
    expect(potMats(r).fang).toBe(5);
    r.win = false;
    expect(potMats(r).fang).toBe(3);
  });

  test('強敵は変わり種を必ず落とす。煮会3までは落とさない', () => {
    const r = newRun(1, [], tune(), 4);
    r.fight = 0;
    startBattle(r, [{ k: 'boar', strong: true }]);
    const e = r.battle!.enemies[0]!;
    expect(e).toMatchObject({ strong: true, hp: 26 });
    e.hp = 1;
    use(r, 'fist');
    expect(r.lootFine).toMatchObject([{ trait: 'thorn' }]);
    const n = newRun(1, [], tune({ fineDrop: 100 }), 3);
    n.battle!.enemies[0]!.hp = 1;
    n.battle!.enemies.length = 1;
    use(n, 'fist');
    expect(n.lootFine).toEqual([]);
  });
});

describe('無限煮会の敵', () => {
  test('1煮会ごとに体力と攻撃が伸びる', () => {
    const t = tune({ hpGrow: 150, atkGrow: 200 });
    const at = (stew: number) => {
      const r = fight([['wolf', 0]], [], t, stew);
      return [r.battle!.enemies[0]!.max, intent(r, r.battle!.enemies[0]!)];
    };
    expect(at(3)).toEqual([12, { t: 'attack', v: 4 }]);
    expect(at(4)).toEqual([18, { t: 'attack', v: 8 }]);
    expect(at(5)).toEqual([27, { t: 'attack', v: 16 }]);
  });

  test('予告した通りに動き、ためた次は必ず大技', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 200; seed++) {
      const r = newRun(seed, ['mix3'], tune(), 4);
      r.fight = 0;
      startBattle(r, ['lizard', 'dragon']);
      let charged = false;
      for (let turn = 0; turn < 8 && r.phase === 'battle'; turn++) {
        hero(r).hp = hero(r).max;
        const lizard = r.battle!.enemies[0]!;
        const next = intent(r, lizard);
        if (charged && lizard.hp) expect(next).toEqual({ t: 'attack', v: 9 });
        charged = next.t === 'charge';
        const events = use(r, 'fist');
        // 倒れた敵は動かない
        if (lizard.hp) {
          seen.add(next.t);
          const did = events.find((e) => 'enemyId' in e && e.enemyId === 0 && (e.type === 'enemyAttack' || e.type === 'enemyCharge'));
          expect(did?.type).toBe(next.t === 'charge' ? 'enemyCharge' : 'enemyAttack');
        }
        for (const g of r.gear) g.d = g.max;
      }
    }
    expect([...seen].sort()).toEqual(['attack', 'charge']);
  });

  test('敵の行動の順番は、毎回同じではない', () => {
    const orders = new Set(
      Array.from({ length: 30 }, (_, i) => {
        const r = newRun(i, [], tune(), 4);
        r.fight = 0;
        startBattle(r, ['dragon']);
        const e = r.battle!.enemies[0]!;
        return Array.from({ length: 3 }, () => {
          const t = intent(r, e).t;
          hero(r).hp = 44;
          use(r, 'fist');
          return t;
        }).join();
      }),
    );
    expect(orders.size).toBeGreaterThan(5);
  });
});

describe('無限煮会の始まりと行き先', () => {
  test('装備は全部持ち越して全回復し、足りない分を足す', () => {
    const carried = [gear('leather', 2), gear('needle', 1, { thorns: 1 })].map((g) => ({ ...g, d: 0 }));
    const r = newRun(1, [], tune(), 4, { carried });
    expect(r.gear.map((g) => g.k)).toEqual(['leather', 'needle', 'sword', 'shield']);
    expect(r.gear.every((g) => g.d === g.max)).toBe(true);
    expect(r.gear[1]).toMatchObject({ lv: 1, plus: { thorns: 1 } });
    expect(new Set(r.gear.map((g) => g.id)).size).toBe(4);
    const full = Array.from({ length: 6 }, () => gear('flame'));
    expect(newRun(1, [], tune(), 4, { carried: full }).gear).toHaveLength(6);
  });

  test('最初に行き先を2つ出す。ボス戦の前は出さない', () => {
    const r = newRun(1, [], tune(), 4);
    expect([r.phase, r.fight, r.road.length, r.path.length]).toEqual(['road', 0, 2, 5]);
    expect(r.path.at(-1)).toEqual(['dragon']);
    expect(newRun(1, [], tune(), 5).path.at(-1)).toHaveLength(2);
    r.fight = 3;
    r.phase = 'battle';
    startBattle(r, ['slime']);
    r.battle!.enemies[0]!.hp = 1;
    use(r, 'fist');
    expect([r.phase, r.road]).toEqual(['camp', []]);
    act(r, { type: 'leaveCamp' });
    expect(r.battle!.enemies.map((e) => e.k)).toEqual(['dragon']);
  });

  test('戦いの行き先を選ぶと、その敵と戦う。勝つと次の行き先が出る', () => {
    const r = newRun(2, [], tune(), 4);
    const road = r.road[1]!;
    expect(act(r, { type: 'leaveCamp' })).toBeNull();
    expect(act(r, { type: 'chooseRoad', i: 1 })).toEqual([{ type: 'battleStart', fight: 1 }]);
    expect(r.battle!.enemies.map((e) => e.k)).toEqual('foes' in road ? road.foes.map((f) => f.k) : []);
    for (const e of r.battle!.enemies) e.hp = 0;
    r.battle!.enemies[0]!.hp = 1;
    use(r, 'fist');
    expect([r.phase, r.road.length]).toEqual(['camp', 2]);
    expect(act(r, { type: 'leaveCamp' })).toEqual([]);
    expect(r.phase).toBe('road');
  });

  test('行き先は、最大3体で、ボス以外', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const r = newRun(seed, [], DEFAULT_TUNE, 8);
      for (let f = 0; f < 4; f++) {
        r.fight = f;
        r.phase = 'camp';
        r.mats = { fang: 0, hide: 0, core: 0 };
        for (const road of r.road) if ('foes' in road) expect(road.foes.length).toBeLessThanOrEqual(3);
      }
      for (const road of r.road) if ('foes' in road) expect(road.foes.map((x) => ENEMIES[x.k].boss)).not.toContain(true);
    }
  });

  const event = (id: EventId, mats: Partial<Mats> = {}): Run => {
    const r = newRun(1, [], tune(), 4);
    r.mats = { fang: 0, hide: 0, core: 0, ...mats };
    r.road = [{ event: id }, { event: id }];
    expect(act(r, { type: 'chooseRoad', i: 0 })).toEqual([{ type: 'eventStart', event: id }]);
    expect([r.phase, r.fight]).toEqual(['event', 1]);
    return r;
  };

  test('行商：素材2つを変わり種1つに替える', () => {
    const r = event('peddler', { hide: 3 });
    expect(act(r, { type: 'chooseEvent', option: 'fang' })).toBeNull();
    expect(act(r, { type: 'chooseEvent', option: 'drink' })).toBeNull();
    act(r, { type: 'chooseEvent', option: 'hide' });
    expect([r.mats.hide, Object.keys(r.fine.hide).length, r.phase, r.road.length]).toEqual([1, 1, 'camp', 2]);
  });

  test('湧き水：回復か、素材2つ', () => {
    const r = event('spring');
    hero(r).hp = 10;
    act(r, { type: 'chooseEvent', option: 'drink' });
    expect(hero(r).hp).toBe(23);
    const s = event('spring');
    act(s, { type: 'chooseEvent', option: 'gather' });
    expect([s.loot.length, s.mats.fang + s.mats.hide + s.mats.core]).toEqual([2, 2]);
  });

  test('古い鍛冶場と怪しい鍋は、体力を払う。力尽きるなら選べない', () => {
    const r = event('forge');
    const id = r.gear[0]!.id;
    expect(act(r, { type: 'chooseEvent', option: 'hammer' })).toBeNull();
    act(r, { type: 'chooseEvent', option: 'hammer', gearId: id });
    expect([hero(r).hp, r.gear[0]!.lv]).toEqual([36, 1]);
    const p = event('oddPot');
    act(p, { type: 'chooseEvent', option: 'taste' });
    expect([hero(p).hp, p.lootFine.length]).toEqual([33, 2]);
    const weak = event('oddPot');
    hero(weak).hp = 11;
    expect(act(weak, { type: 'chooseEvent', option: 'taste' })).toBeNull();
    expect(act(weak, { type: 'chooseEvent', option: 'pass' })).toBeTruthy();
  });
});

describe('コースの終わり方', () => {
  const won = (p: ReturnType<typeof emptyProgress>, stew: number) => {
    const r = newRun(stew, [], tune(), stew);
    r.win = true;
    return settle(p, r);
  };

  test('煮会3に勝つと、無限煮会へ進むか終えるかを選べる', () => {
    const p = emptyProgress();
    for (const s of [1, 2, 3]) won(p, s);
    expect([courseDone(p.course), canExtend(p.course), stewNo(p.course), p.best]).toEqual([false, true, 4, 3]);
    expect(endCourse(p.course)).toBe(true);
    expect([courseDone(p.course), canExtend(p.course), stewNo(p.course)]).toEqual([true, false, 3]);
  });

  test('無限煮会は、1回負けたら終わり。負けた煮では何も作らない', () => {
    const p = emptyProgress();
    for (const s of [1, 2, 3, 4]) won(p, s);
    const r = newRun(9, [], tune(), 5);
    r.mats.core = 9;
    expect(settle(p, r)).toMatchObject({ stew: 5, win: false, relic: null });
    expect([courseDone(p.course), stewNo(p.course), p.best, endCourse(p.course)]).toEqual([true, 5, 4, false]);
  });

  test('煮会3より前は、負けても続き、終えることはできない', () => {
    const p = emptyProgress();
    settle(p, newRun(1, [], tune()));
    expect([courseDone(p.course), canExtend(p.course), endCourse(p.course)]).toEqual([false, false, false]);
  });
});

test('無限煮会の途中経過を、そのまま読み直せる', () => {
  const map = new Map<string, string>();
  const s: KeyValue = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) };
  const runs = [newRun(1, ['fang1', 'fang1'], tune(), 6), fight([['wolf', 0]])];
  const ev = newRun(1, [], tune(), 4);
  ev.road = [{ event: 'spring' }, { event: 'spring' }];
  act(ev, { type: 'chooseRoad', i: 0 });
  const strong = newRun(1, [], tune(), 4);
  strong.fight = 0;
  startBattle(strong, [{ k: 'turtle', strong: true }]);
  strong.gear[0]!.plus = { atk: 3 };
  for (const r of [...runs, ev, strong]) {
    createStore(() => s).saveRun(r);
    expect(createStore(() => s).loadRun()).toEqual(r);
  }
});

test('以前の記録は、装備の段と煮物の数を足して読む', () => {
  const chest = [{ id: 1, k: 'sword', d: 1, max: 3, up: 0 }];
  const course = { stews: [], owned: ['fang1'], equipped: ['fang1'], style: 'guard', offer: [], lost: 0, chest };
  const p = readProgress(JSON.stringify({ codex: ['fang1'], plays: 1, wins: 1, course }));
  expect(p).toMatchObject({ best: 0, course: { counts: { fang1: 1 }, ended: false, chest: [{ ...chest[0], lv: 0 }] } });
  expect(emptyCourse().counts).toEqual({});
});
