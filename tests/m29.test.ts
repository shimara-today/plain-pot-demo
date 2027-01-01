/** 初期煮物、耐久の上限、入れなかった素材、小釜へ戻る、記録、称号 */
import { describe, expect, test } from 'vitest';
import { makeGear } from '../src/core/camp.ts';
import { TITLE_IDS } from '../src/core/data/titles.ts';
import { choicesOf } from '../src/core/pick.ts';
import { activeStyle, carryCount, emptyProgress, play, relicsFor, settle, startOf, startRecord, syncRelics, toggleRelic, toggleStyle, usedSlots, type Progress } from '../src/core/progress.ts';
import { act, newRun } from '../src/core/run.ts';
import { readProgress } from '../src/platform/save.ts';
import type { Run } from '../src/core/types.ts';
import { PLAIN, battle, camp, use } from './helpers.ts';

const won = (n: number, p = emptyProgress()): Progress => {
  p.course.stews = Array.from({ length: n }, () => ({ win: true, fight: 7, turns: 1, relic: null }));
  return p;
};

describe('初期煮物', () => {
  test('枠を1つ使い、外すとほかの煮物を4つ付けられる', () => {
    const c = won(1).course;
    Object.assign(c, { style: 'blood', owned: ['fang1', 'hide1', 'core1', 'mix1'], equipped: ['fang1', 'hide1', 'core1'] });
    expect([usedSlots(c), toggleRelic(c, 'mix1')]).toEqual([4, false]);
    expect(toggleStyle(c, PLAIN, 0)).toBe(true);
    expect([activeStyle(c), toggleRelic(c, 'mix1')]).toEqual([null, true]);
    expect(toggleStyle(c, PLAIN, 0)).toBe(false);
  });

  test('外しても、最初の装備は変わらない', () => {
    const c = won(0).course;
    c.style = 'staff';
    c.styleOn = false;
    const r = newRun(1, [], PLAIN, 1, startOf(c, PLAIN));
    expect([r.style, r.gear.map((g) => g.k)]).toEqual([null, ['sword', 'shield', 'wand', 'wand']]);
  });

  test('無限煮会の途中で外すと、すぐ効かなくなる', () => {
    const c = won(3).course;
    c.style = 'blood';
    const r = newRun(1, [], PLAIN, 4, startOf(c, PLAIN));
    expect(r.heroes[0]!.max).toBe(34);
    toggleStyle(c, PLAIN, r.gear.length, 4);
    syncRelics(c, r);
    expect([r.style, r.heroes[0]!.max, r.heroes[0]!.hp]).toEqual([null, 44, 34]);
  });

  test('げんこつ団子は、装備が6つある間は付けられず、煮会の変わり目でも装備は消えない', () => {
    const p = won(2);
    Object.assign(p.course, { style: 'fist', styleOn: false });
    expect([toggleStyle(p.course, PLAIN, 6), toggleStyle(p.course, PLAIN, 5)]).toEqual([false, true]);
    const r = newRun(1, [], PLAIN, 3);
    while (r.gear.length < 6) r.gear.push(makeGear(r, 'spike', false));
    Object.assign(r, { phase: 'pot', win: true });
    settle(p, r);
    expect(p.course.styleOn).toBe(false);
    expect(newRun(1, [], PLAIN, 4, startOf(p.course, PLAIN)).gear).toHaveLength(6);
  });

  test('引き継ぐ数は、装備の枠を超えない', () => {
    const c = won(2).course;
    Object.assign(c, { style: 'fist', chest: Array(5).fill(makeGear(camp({}), 'sword', false)) });
    expect(carryCount(c, PLAIN)).toBe(2);
  });
});

describe('耐久の上限', () => {
  test('カスタムゲームで、装備の耐久を上限より大きくしたら、その耐久で始まる', () => {
    const tune = { ...PLAIN, gear: { ...PLAIN.gear, sword: { ...PLAIN.gear.sword, d: 20 } } };
    expect(newRun(1, [], tune).gear.find((g) => g.k === 'sword')).toMatchObject({ d: 20, max: 20 });
  });

  const near = (max: number, style: Run['style'] = null) => {
    const r = camp({ fang: 4, hide: 2 }, [], PLAIN, 4);
    r.style = style;
    const g = r.gear[0]!;
    Object.assign(g, { d: 1, max, up: max - 3 });
    r.heroes[0]!.hp = 20;
    return { r, g };
  };

  test('鍛錬で15を超えず、超えた分だけ回復する。見本も同じ', () => {
    const { r, g } = near(15);
    const [c] = choicesOf(r, [{ mat: 'fang' }, { mat: 'fang' }], g);
    expect(c).toMatchObject({ heal: 1, next: { d: 15, max: 15 } });
    expect(act(r, c!.action)).toContainEqual({ type: 'heal', amount: 1, hp: 21 });
    expect(g).toMatchObject({ d: 15, max: 15, up: 12 });
  });

  test('鉄鍋のおこげなら20まで。外しても、付いた耐久は減らない', () => {
    const { r, g } = near(19, 'smith');
    act(r, { type: 'repair', mat: 'fang', gearId: g.id });
    expect([g.max, r.heroes[0]!.hp]).toEqual([20, 21]);
    r.style = null;
    g.d = 1;
    act(r, { type: 'repair', mat: 'fang', gearId: g.id });
    expect([g.max, g.d, r.heroes[0]!.hp]).toEqual([20, 20, 22]);
  });

  test('合成でも超えない', () => {
    const { r, g } = near(15);
    act(r, { type: 'reforge', mat: 'hide', gearId: g.id });
    expect([g.k, g.max, r.heroes[0]!.hp]).toEqual(['leather', 15, 23]);
  });

  test('ごった煮でも超えない', () => {
    const g = { ...makeGear(camp({}), 'sword', false), max: 14, d: 1, up: 11 };
    const r = newRun(1, ['mix1', 'mix1', 'mix1'], PLAIN, 4, { carried: [g], missing: 10 });
    expect([r.gear[0]!.max, r.gear[0]!.d, r.heroes[0]!.hp]).toEqual([15, 15, 36]);
  });
});

describe('大釜に入れなかった素材', () => {
  test('2つごとに、次の煮会から最大体力+1。コースの間は続く', () => {
    const p = won(0);
    const r = newRun(1, [], PLAIN, 1);
    Object.assign(r, { phase: 'pot', win: true, mats: { fang: 3, hide: 1, core: 1 }, fine: { fang: {}, hide: { hard: 1 }, core: {} } });
    expect(settle(p, r, { fang: 1, hide: 1, core: 0 }).bonusHp).toBe(2);
    p.course.lost = 0;
    expect(newRun(1, [], PLAIN, 2, startOf(p.course, PLAIN)).heroes[0]).toMatchObject({ hp: 46, max: 46 });
  });
});

describe('小釜へ戻る', () => {
  test('素材も、拾った壺も変わらない。決めた後と、煮会の最初は戻れない', () => {
    const r = newRun(1, [], PLAIN, 4);
    expect(act(r, { type: 'backToCamp' })).toBeNull();
    act(r, { type: 'chooseRoad', i: 0 });
    for (const e of r.battle!.enemies) e.hp = 1;
    while (r.phase === 'battle') use(r, 'fist', r.battle!.enemies.find((e) => e.hp)!.id);
    r.found = true;
    const before = structuredClone(r);
    act(r, { type: 'leaveCamp' });
    expect(r.phase).toBe('road');
    act(r, { type: 'backToCamp' });
    expect(r).toEqual(before);
    act(r, { type: 'leaveCamp' });
    act(r, { type: 'chooseRoad', i: 0 });
    expect([r.found, act(r, { type: 'backToCamp' })]).toEqual([false, null]);
  });
});

describe('煮会3に勝った時の記録', () => {
  const win3 = (p: Progress) => {
    p.codex = ['fang1'];
    Object.assign(p.course, { style: 'blood', owned: ['fang1'], equipped: ['fang1'], counts: { fang1: 2 }, bonusHp: 3 });
    const r = newRun(1, relicsFor(p.course, 3), PLAIN, 3, startOf(p.course, PLAIN));
    r.heroes[0]!.hp = 11;
    r.gear[0]!.max = 9;
    Object.assign(r, { phase: 'pot', win: true, mats: { fang: 0, hide: 4, core: 0 } });
    settle(p, r);
  };

  test('記録から始めると、勝った時と同じ状態になる。元の記録は変わらない', () => {
    const p = won(2);
    win3(p);
    const start = (q: Progress) => newRun(7, relicsFor(q.course, 4), PLAIN, 4, startOf(q.course, PLAIN));
    const now = start(p);
    const saved = JSON.stringify(p.records);
    p.course = emptyProgress().course;
    expect(startRecord(p, 0)).toBe(true);
    expect(start(p)).toEqual(now);
    expect(readProgress(JSON.stringify(p))).toEqual(p);
    p.course.owned.push('mix1');
    p.course.chest.pop();
    expect(JSON.stringify(p.records)).toBe(saved);
    expect(startRecord(p, 1)).toBe(false);
  });

  test('新しい順に5件。カスタムゲームと、負けた時は残さない', () => {
    const p = emptyProgress();
    for (let i = 0; i < 7; i++) win3(won(2, Object.assign(p, { course: emptyProgress().course })));
    expect(p.records).toHaveLength(5);
    const c = won(2);
    c.course.custom = { heroHp: 99 };
    win3(c);
    expect(c.records).toEqual([]);
  });
});

describe('称号', () => {
  const last = (r: Run) => {
    r.path = [[]];
    r.fight = 1;
    return r;
  };

  test('素手でドラゴンにとどめを刺す', () => {
    for (const [k, got] of [['fist', true], ['sword', false]] as const) {
      const p = won(2);
      const r = battle([['dragon', 0]]);
      r.battle!.enemies[0]!.hp = 1;
      play(p, r, { type: 'useGear', gearId: k === 'fist' ? 0 : r.gear[0]!.id, targetId: 0 });
      expect(p.titles.includes('bare'), k).toBe(got);
    }
  });

  test('ボス戦で体力を減らさず、何も壊さず、何も鍛えずに勝つ', () => {
    const p = won(2);
    const r = last(battle([['slime', 0]]));
    r.battle!.enemies[0]!.hp = 1;
    play(p, r, { type: 'useGear', gearId: 0, targetId: 0 });
    expect(p.titles).toEqual(['unhurt', 'keeper', 'plain']);
    expect(p.course.titled).toEqual(p.titles);

    const q = won(2);
    const s = last(battle([['slime', 0]]));
    Object.assign(s.stats, { broke: 1, craft: 1 });
    play(q, s, { type: 'useGear', gearId: 0, targetId: 0 });
    expect(s.battle!.hurt).toBe(true);
    s.battle!.enemies[0]!.hp = 1;
    play(q, s, { type: 'useGear', gearId: 0, targetId: 0 });
    expect([s.phase, q.titles]).toEqual(['pot', []]);
  });

  test('無限煮会7に勝つ。カスタムゲームでは取れず、効かない', () => {
    for (const custom of [null, {}]) {
      const p = won(6);
      p.course.custom = custom;
      const r = last(battle([['slime', 0]], [], PLAIN, 7));
      r.battle!.enemies[0]!.hp = 1;
      play(p, r, { type: 'useGear', gearId: 0, targetId: 0 });
      expect(p.titles.includes('deep')).toBe(!custom);
      expect(startOf(p.course, PLAIN, [], 'deep').title).toBe(custom ? null : 'deep');
    }
  });

  test('効果は次の煮会から', () => {
    const [bare, unhurt, keeper, plain, deep] = TITLE_IDS.map((title) => newRun(1, [], PLAIN, 1, { title }));
    expect(use(bare!, 'fist').find((e) => e.type === 'hit')).toMatchObject({ dmg: 4 });
    expect(PLAIN.gear.fist.atk).toBe(3);
    expect(unhurt!.heroes[0]!.block).toBe(2);
    expect([keeper!.heroes[0]!.max, deep!.heroes[0]!.max]).toEqual([47, 49]);
    expect(plain!.mats).toEqual({ fang: 1, hide: 1, core: 1 });
  });
});

test('以前のコースの流儀は、付けている初期煮物として読む', () => {
  const old = { codex: [], plays: 1, course: { stews: [], owned: [], equipped: [], style: 'guard', offer: ['guard'], lost: 0, chest: [] } };
  const p = readProgress(JSON.stringify(old));
  expect([p.course.style, p.course.styleOn, p.titles, p.records]).toEqual(['guard', true, [], []]);
});
