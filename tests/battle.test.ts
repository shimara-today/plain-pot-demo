import { describe, expect, test } from 'vitest';
import { incoming, intent, planOf, willBreak } from '../src/core/battle.ts';
import { ENEMIES } from '../src/core/data/enemies.ts';
import { act } from '../src/core/run.ts';
import type { Gear } from '../src/core/types.ts';
import { battle, give, use } from './helpers.ts';

const foe = (r: ReturnType<typeof battle>, i = 0) => r.battle!.enemies[i]!;
const hero = (r: ReturnType<typeof battle>) => r.heroes[0]!;

describe('装備', () => {
  test.each([
    ['sword', 6, 0],
    ['wand', 4, 0],
    // 棘の盾は、攻撃3と、受けた時に返すトゲ1
    ['spike', 4, 6],
    ['flame', 12, 0],
    ['fist', 3, 0],
  ] as const)('%s は %i ダメージ', (k, dmg, block) => {
    const r = battle([['dragon', 0]]);
    if (k !== 'fist') give(r, k);
    use(r, k);
    expect(foe(r).hp).toBe(39 - dmg);
    expect(hero(r).hp).toBe(44 - (6 - block));
  });

  test('杖は全員に当たる', () => {
    const r = battle([['wolf', 0], ['slime', 0]]);
    use(r, 'wand');
    expect(r.battle!.enemies.map((e) => e.hp)).toEqual([8, 6]);
  });

  test('癒しの壺は回復と守り。最大体力は超えない', () => {
    const r = battle([['slime', 0]]);
    give(r, 'tonic', 3);
    hero(r).hp = 40;
    use(r, 'tonic');
    expect(hero(r).hp).toBe(44);
  });

  test('使うと耐久が減り、0で壊れて使えなくなる。素手は壊れない', () => {
    const r = battle([['dragon', 1]]);
    const id = give(r, 'flame', 1);
    expect(use(r, 'flame').some((e) => e.type === 'gearBroke')).toBe(true);
    expect(act(r, { type: 'useGear', gearId: id, targetId: 0 })).toBeNull();
    expect(use(r, 'fist')).toBeTruthy();
    expect(r.gear.some((g) => g.id === id)).toBe(true);
  });

  test('倒れた敵を狙うと、残っている敵に当たる', () => {
    const r = battle([['slime', 0], ['wolf', 0]]);
    foe(r, 0).hp = 0;
    use(r, 'sword', 0);
    expect(foe(r, 1).hp).toBe(6);
  });
});

describe('敵の行動', () => {
  test.each(Object.entries(ENEMIES))('%s は決まった順番を繰り返す', (k, def) => {
    const r = battle([[k as keyof typeof ENEMIES, 0]]);
    for (let i = 0; i < def.moves.length * 2; i++) {
      expect(intent(r, foe(r))).toEqual(def.moves[i % def.moves.length]);
      foe(r).step++;
    }
  });

  test('敵の守りは、次に行動するまで残る', () => {
    const r = battle([['turtle', 0]]);
    use(r, 'fist');
    expect(foe(r).guard).toBe(6);
    const hp = foe(r).hp;
    use(r, 'sword');
    expect(foe(r).hp).toBe(hp);
    expect(foe(r).guard).toBe(0);
  });

  test('11ターン目から攻撃が1ずつ上がる', () => {
    const r = battle([['wolf', 0]]);
    r.battle!.turn = 10;
    expect(intent(r, foe(r))).toEqual({ t: 'attack', v: 4 });
    r.battle!.turn = 12;
    expect(intent(r, foe(r))).toEqual({ t: 'attack', v: 6 });
  });
});

describe('守りと攻撃低下', () => {
  test('防いだ分だけ、次のターンの攻撃が下がり、予告にも出る', () => {
    const r = battle([['lizard', 2]]);
    const ev = use(r, 'shield');
    expect(hero(r).hp).toBe(43);
    expect(ev).toContainEqual({ type: 'weaken', enemyId: 0, amount: 8 });
    expect(intent(r, foe(r))).toEqual({ t: 'attack', v: 0, times: 2 });
    use(r, 'fist');
    expect(hero(r).hp).toBe(43);
  });

  test('下がるのは次のターンだけ。ためるなら使われずに消える', () => {
    const r = battle([['lizard', 0]]);
    use(r, 'shield');
    expect(foe(r).weak).toBe(6);
    use(r, 'fist');
    expect(intent(r, foe(r))).toEqual({ t: 'attack', v: 9 });
  });

  test('敵ごとに数える。余った守りだけが次の敵に回る', () => {
    const r = battle([['wolf', 2], ['slime', 0]]);
    use(r, 'shield');
    expect(r.battle!.enemies.map((e) => e.weak)).toEqual([7, 1]);
    expect(hero(r).hp).toBe(42);
  });

  test('自分の守りはターンの終わりに消える', () => {
    const r = battle([['dragon', 1]]);
    use(r, 'shield');
    expect(hero(r).block).toBe(0);
  });
});

describe('戦闘を変える煮物', () => {
  test('牙1：攻撃+1', () => {
    const r = battle([['dragon', 0]], ['fang1']);
    use(r, 'sword');
    expect(foe(r).hp).toBe(32);
  });

  test('牙2：倒すと体力+3', () => {
    const r = battle([['slime', 0], ['dragon', 1]], ['fang2']);
    hero(r).hp = 20;
    foe(r).hp = 1;
    use(r, 'fist');
    expect(hero(r).hp).toBe(23);
  });

  test('牙3：最初の攻撃が2倍。杖なら全員、守りでは消えない', () => {
    const r = battle([['wolf', 0], ['dragon', 2]], ['fang1', 'fang3']);
    use(r, 'shield');
    use(r, 'wand');
    expect(r.battle!.enemies.map((e) => e.hp)).toEqual([2, 29]);
    use(r, 'sword', 1);
    expect(foe(r, 1).hp).toBe(22);
  });

  test('皮3：受ける攻撃-1。1より下がらない', () => {
    const r = battle([['slime', 0]], ['hide3']);
    expect(intent(r, foe(r))).toEqual({ t: 'attack', v: 2 });
  });

  test('混3：1回だけ体力半分で起き上がる', () => {
    const r = battle([['dragon', 0]], ['mix3']);
    hero(r).hp = 1;
    use(r, 'fist');
    expect(hero(r).hp).toBe(22);
    hero(r).hp = 1;
    foe(r).step = 0;
    use(r, 'fist');
    expect(r.phase).toBe('pot');
    expect(r.win).toBe(false);
  });

  test('混2：勝つと素材が1つ多い', () => {
    const r = battle([['slime', 0]], ['mix2']);
    foe(r).hp = 1;
    use(r, 'fist');
    expect(r.loot).toHaveLength(3);
  });
});

describe('勝敗', () => {
  test('勝つと体力+6と素材。小釜へ進む', () => {
    const r = battle([['wolf', 0]]);
    foe(r).hp = 1;
    hero(r).hp = 30;
    use(r, 'fist');
    expect(hero(r).hp).toBe(36);
    expect(r.mats).toEqual({ fang: 2, hide: 0, core: 0 });
    expect(r.phase).toBe('camp');
  });

  test('最後の戦いに勝つと大釜へ進む', () => {
    const r = battle([['dragon', 0]]);
    r.fight = r.path.length;
    foe(r).hp = 1;
    use(r, 'fist');
    expect([r.phase, r.win]).toEqual(['pot', true]);
  });
});

test('受ける合計は、実際に減る体力と同じ。元の戦闘は変えない', () => {
  for (const k of ['fist', 'shield', 'spike', 'flame'] as const) {
    const r = battle([['wolf', 0], ['dragon', 0]]);
    if (k !== 'fist') give(r, k);
    const id = k === 'fist' ? 0 : r.gear.find((g) => g.k === k)!.id;
    const was = structuredClone(r);
    const n = incoming(planOf(r, id, 0)!.run);
    expect(r).toEqual(was);
    const hp = hero(r).hp;
    use(r, k);
    expect(hp - hero(r).hp).toBe(n);
  }
});

test('使うと壊れる装備だけが、壊れる見込みになる。もう壊れている物は含まない', () => {
  const r = battle([['dragon', 0]]);
  const [last, more, gone] = [1, 2, 0].map((d) => (give(r, 'sword', d), r.gear.at(-1)!)) as [Gear, Gear, Gear];
  const after = (id: number) => planOf(r, id, foe(r).id)!.run;
  expect(willBreak(after(last.id), last)).toBe(true);
  expect(willBreak(after(more.id), more)).toBe(false);
  expect(willBreak(after(last.id), more)).toBe(false);
  expect(willBreak(after(last.id), gone)).toBe(false);
});
