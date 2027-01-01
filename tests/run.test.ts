import { createHash } from 'node:crypto';
import { expect, test } from 'vitest';
import { intent, startBattle } from '../src/core/battle.ts';
import { LEVELS, stages } from '../src/core/data/levels.ts';
import { RELIC_IDS } from '../src/core/data/relics.ts';
import { DEFAULT_TUNE, readTune } from '../src/core/data/tune.ts';
import { rnd } from '../src/core/rng.ts';
import { act, newRun } from '../src/core/run.ts';
import type { Action, Run } from '../src/core/types.ts';
import { PLAIN } from './helpers.ts';

function autoplay(seed: number): { run: Run; log: string } {
  const run = newRun(seed, ['mix2']);
  const log: unknown[] = [];
  while (run.phase !== 'pot') {
    if (run.phase === 'camp') {
      log.push(act(run, { type: 'craft', a: 'fang', b: 'core', replaceId: run.gear[0]!.id }), act(run, { type: 'leaveCamp' }));
    } else {
      const g = run.gear.find((x) => x.d > 0);
      log.push(act(run, { type: 'useGear', gearId: g?.id ?? 0, targetId: 0 }));
    }
  }
  return { run, log: JSON.stringify(log) };
}

test('同じシードと同じ行動なら、同じ結果になる', () => {
  for (let s = 1; s <= 50; s++) expect(autoplay(s)).toEqual(autoplay(s));
  expect(autoplay(1).log).not.toBe(autoplay(2).log);
});

test('保存して読み直しても、続きが変わらない', () => {
  const a = newRun(9, []);
  act(a, { type: 'useGear', gearId: 1, targetId: 0 });
  const b = JSON.parse(JSON.stringify(a)) as Run;
  const next = { type: 'useGear', gearId: 0, targetId: 0 } as const;
  expect(act(b, next)).toEqual(act(a, next));
  expect(b).toEqual(a);
});

test('戦闘の並びは、戦闘数に合わせて段の候補から選ばれる', () => {
  expect(stages(5)).toEqual([0, 1, 2, 3, 4]);
  expect(stages(7)).toEqual([0, 1, 1, 2, 2, 3, 4]);
  for (const fights of [2, 3, 5, 7, 12])
    for (let s = 1; s <= 20; s++) {
      const { path } = newRun(s, [], { ...DEFAULT_TUNE, fights });
      expect(path).toHaveLength(fights);
      path.forEach((g, i) => expect(LEVELS[stages(fights)[i]!]).toContainEqual(g));
    }
});

test('周ごとに敵の体力と攻撃が上がる', () => {
  const foe = (stew: number) => {
    const r = newRun(1, [], DEFAULT_TUNE, stew);
    startBattle(r, ['dragon']);
    return [r.battle!.enemies[0]!.hp, intent(r, r.battle!.enemies[0]!)];
  };
  expect(foe(1)).toEqual([53, { t: 'attack', v: 7 }]);
  expect(foe(2)).toEqual([62, { t: 'attack', v: 8 }]);
  expect(foe(3)).toEqual([72, { t: 'attack', v: 9 }]);
});

test('装備の数値を途中で変えると、すぐに反映する。元の表は変わらない', () => {
  const r = newRun(1, [], PLAIN);
  startBattle(r, ['dragon']);
  r.tune.gear.sword.atk = 20;
  act(r, { type: 'useGear', gearId: 1, targetId: 0 });
  expect(r.battle!.enemies[0]!.hp).toBe(19);
  expect(DEFAULT_TUNE.gear.sword.atk).toBe(6);
});

test('読んだ数値は使える範囲に直し、おかしな項目は初期値にする', () => {
  expect(readTune(null)).toEqual(DEFAULT_TUNE);
  expect(readTune(JSON.parse(JSON.stringify(DEFAULT_TUNE)))).toEqual(DEFAULT_TUNE);
  const t = readTune({ fights: 99, heroHp: 'x', repairCost: 0, stews: [{ hp: 2.25 }], gear: { flame: { atk: 9, d: 0 }, fist: { d: 5 } } });
  expect([t.fights, t.heroHp, t.repairCost, t.stews[0], t.stews[1]]).toEqual([12, 44, 1, { hp: 2.25, atk: DEFAULT_TUNE.stews[0]!.atk }, DEFAULT_TUNE.stews[1]]);
  expect([t.gear.flame.atk, t.gear.flame.d, t.gear.fist.d]).toEqual([9, 1, 0]);
});

test('以前の形で保存した数値は、変えた項目だけを引き継ぐ', () => {
  const laps = [{ hp: 1.15, atk: 1 }, { hp: 1.3, atk: 1.1 }, { hp: 1.45, atk: 1.2 }];
  const same = readTune({ laps, gear: { spike: { atk: 5 }, flame: { atk: 9 } } });
  expect([same.stews, same.gear.spike.atk, same.gear.flame.atk]).toEqual([DEFAULT_TUNE.stews, DEFAULT_TUNE.gear.spike.atk, 9]);
  const changed = readTune({ laps: [{ hp: 2, atk: 1 }, laps[1], laps[2]] });
  expect(changed.stews[0]).toEqual({ hp: 2, atk: 1 });
});

test('固定の行動300回分の結果が変わらない（敵や装備の数値を変えたら、値を置き換える）', () => {
  const M = ['fang', 'hide', 'core'] as const;
  const h = createHash('sha256');
  for (let i = 0; i < 300; i++) {
    const q = { r: i * 31 + 7 };
    const r = newRun(i, RELIC_IDS.filter(() => rnd(q) < 0.25).slice(0, 3), PLAIN);
    const n = (max: number) => Math.floor(rnd(q) * max);
    while (r.phase !== 'pot') {
      const a: Action =
        r.phase === 'battle'
          ? { type: 'useGear', gearId: [0, ...r.gear.map((g) => g.id)][n(r.gear.length + 1)]!, targetId: n(2) }
          : (
              [
                { type: 'repair', mat: M[n(3)]!, gearId: r.gear[n(r.gear.length)]!.id },
                { type: 'craft', a: M[n(3)]!, b: M[n(3)]!, replaceId: r.gear[n(r.gear.length)]!.id },
                { type: 'leaveCamp' },
              ] satisfies Action[]
            )[n(3)]!;
      const e = act(r, a);
      // 後から足した項目は除いて、前と比べる
      h.update(
        JSON.stringify([
          e,
          r.mats,
          r.gear.map(({ up: _up, lv: _lv, ...g }) => g),
          r.heroes.map(({ thorns: _t, weak: _w, ...x }) => x),
          r.phase,
          r.r,
          r.battle?.enemies.map(({ half: _h, ...x }) => x),
        ]),
      );
    }
  }
  expect(h.digest('hex')).toBe('7992938dcc8ba255b19f4f18724facb403065634499c9348bdf6f7c52cf066a9');
});

test('できない行動では、何も変わらない', () => {
  const r = newRun(1, []);
  const before = JSON.stringify(r);
  expect(act(r, { type: 'leaveCamp' })).toBeNull();
  expect(act(r, { type: 'craft', a: 'fang', b: 'core' })).toBeNull();
  expect(act(r, { type: 'useGear', gearId: 99, targetId: 0 })).toBeNull();
  expect(JSON.stringify(r)).toBe(before);
});
