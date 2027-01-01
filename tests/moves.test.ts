/** 敵の新しい行動と、トゲ、気弱 */
import { describe, expect, test } from 'vitest';
import { intent } from '../src/core/battle.ts';
import { ENEMIES, type EnemyId } from '../src/core/data/enemies.ts';
import { act } from '../src/core/run.ts';
import { battle, give, use } from './helpers.ts';

const foe = (r: ReturnType<typeof battle>, i = 0) => r.battle!.enemies[i]!;
const hero = (r: ReturnType<typeof battle>) => r.heroes[0]!;

describe('トゲ', () => {
  test('守り切っても、攻撃を受けるたびに返す。戦の間は消えない', () => {
    const r = battle([['lizard', 0]]);
    hero(r).thorns = 2;
    const ev = use(r, 'shield');
    expect(ev.filter((e) => e.type === 'thorns')).toHaveLength(2);
    expect([foe(r).hp, hero(r).hp, hero(r).thorns]).toEqual([11, 44, 2]);
  });

  test('装備で増える', () => {
    const r = battle([['dragon', 2]]);
    give(r, 'tusk');
    give(r, 'needle');
    use(r, 'tusk');
    expect(hero(r).thorns).toBe(2);
    use(r, 'needle');
    expect(hero(r).thorns).toBe(5);
  });

  test('敵の番に全滅したら勝ち。素材も手に入る', () => {
    const r = battle([['slime', 0]]);
    hero(r).thorns = 9;
    foe(r).hp = 4;
    const ev = use(r, 'shield');
    expect(ev.at(-1)).toMatchObject({ type: 'win' });
    expect([r.phase, r.mats.core]).toEqual(['camp', 1]);
  });

  test('倒れた敵は、残りの攻撃をしない', () => {
    const r = battle([['lizard', 0], ['dragon', 2]]);
    hero(r).thorns = 1;
    foe(r).hp = 1;
    const ev = use(r, 'shield');
    expect(ev.filter((e) => e.type === 'enemyAttack')).toHaveLength(1);
  });

  test('次の戦には持ち越さない', () => {
    const r = battle([['slime', 0]]);
    hero(r).thorns = 5;
    foe(r).hp = 1;
    use(r, 'fist');
    act(r, { type: 'leaveCamp' });
    expect(hero(r).thorns).toBe(0);
  });
});

describe('連続攻撃', () => {
  test('守りは順に減り、防いだ合計が、次の攻撃の1回ごとに引かれる', () => {
    const r = battle([['dragon', 0]]);
    foe(r).half = true;
    expect(intent(r, foe(r))).toEqual({ t: 'attack', v: 4, times: 3 });
    const ev = use(r, 'shield');
    expect(ev.filter((e) => e.type === 'enemyAttack').map((e) => e.dmg)).toEqual([0, 0, 4]);
    expect(foe(r).weak).toBe(8);
    expect(intent(r, foe(r))).toEqual({ t: 'bite', v: 0 });
  });
});

describe('かじる', () => {
  test('このターンに使った装備の耐久を、もう1減らす', () => {
    const r = battle([['turtle', 1]]);
    const id = give(r, 'flame', 3);
    const ev = use(r, 'flame');
    expect(ev).toContainEqual({ type: 'bite', gearId: id, d: 1 });
    expect(hero(r).hp).toBe(39);
  });

  test('使って壊れた装備と、素手は減らない', () => {
    const r = battle([['turtle', 1]]);
    give(r, 'flame', 1);
    expect(use(r, 'flame').some((e) => e.type === 'bite')).toBe(false);
    foe(r).step = 1;
    expect(use(r, 'fist').some((e) => e.type === 'bite')).toBe(false);
    expect(r.stats.broke).toBe(1);
  });

  test('かじられて壊れることがある', () => {
    const r = battle([['turtle', 1]]);
    give(r, 'flame', 2);
    expect(use(r, 'flame').filter((e) => e.type === 'gearBroke')).toHaveLength(1);
  });
});

describe('威嚇と気弱', () => {
  test('次の一振りだけ下がり、使うと消える', () => {
    const r = battle([['dragon', 1]]);
    expect(use(r, 'shield')).toContainEqual({ type: 'threaten', enemyId: 0, amount: 3, weak: 3 });
    expect(hero(r).weak).toBe(3);
    const hp = foe(r).hp;
    const ev = use(r, 'sword');
    expect(ev[0]).toMatchObject({ type: 'useGear', weak: 3 });
    expect([foe(r).hp, hero(r).weak]).toEqual([hp - 3, 0]);
  });

  test('守りの装備を使っても消える', () => {
    const r = battle([['dragon', 2]]);
    hero(r).weak = 3;
    use(r, 'shield');
    expect(hero(r).weak).toBe(0);
  });
});

describe('後半の動き', () => {
  test('予告した行動を終えてから切り替わる。予告と実際は同じ', () => {
    const r = battle([['dragon', 3]]);
    foe(r).hp = 24;
    const next = intent(r, foe(r));
    const ev = use(r, 'sword');
    expect(next).toEqual({ t: 'attack', v: 14 });
    expect(ev).toContainEqual({ type: 'enemyAttack', enemyId: 0, dmg: 14, blocked: 0, hp: 30, block: 0 });
    expect(ev).toContainEqual({ type: 'enrage', enemyId: 0 });
    expect([foe(r).half, foe(r).step]).toEqual([true, 0]);
    expect(intent(r, foe(r))).toEqual(ENEMIES.dragon.half![0]);
  });

  test('半分より多いうちは切り替わらない', () => {
    const r = battle([['dragon', 0]]);
    foe(r).hp = 27;
    use(r, 'sword');
    expect(foe(r).half).toBe(false);
  });

  test.each(Object.keys(ENEMIES) as EnemyId[])('%s は、予告どおりに動く', (k) => {
    const r = battle([[k, 0]]);
    hero(r).hp = hero(r).max = 999;
    for (let i = 0; i < 12 && r.phase === 'battle'; i++) {
      const a = intent(r, foe(r));
      const ev = use(r, 'fist');
      if (r.phase !== 'battle') break;
      if (a.t === 'attack') expect(ev.filter((e) => e.type === 'enemyAttack')).toHaveLength(a.times ?? 1);
      if (a.t === 'attack' || a.t === 'bite') expect(ev.find((e) => e.type === 'enemyAttack')).toMatchObject({ dmg: a.v });
      else expect(ev.some((e) => e.type === (a.t === 'guard' ? 'enemyGuard' : a.t === 'charge' ? 'enemyCharge' : 'threaten'))).toBe(true);
    }
  });
});

test('トゲの撃破で回復しても、力尽きた後は生き残らない', () => {
  const r = battle([['wolf', 2]], ['fang2']);
  r.heroes[0]!.hp = 1;
  r.heroes[0]!.thorns = 99;
  use(r, 'fist');
  expect([r.phase, r.win, r.heroes[0]!.hp]).toEqual(['pot', false, 0]);
});
