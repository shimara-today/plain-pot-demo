/** 小釜の総当たり。素材を入れられるか、できることが全部出るか、見本と結果が同じか */
import { describe, expect, test } from 'vitest';
import { haveMat, makeGear } from '../src/core/camp.ts';
import type { RelicId } from '../src/core/data/relics.ts';
import { canAdd, choicesOf, leftAll, leftOf, plansFor, type Picked } from '../src/core/pick.ts';
import { act } from '../src/core/run.ts';
import { MAT_IDS, TRAIT_IDS, type Action, type FineMats, type Mats, type Run, type TraitId } from '../src/core/types.ts';
import { PLAIN, camp } from './helpers.ts';

const none = (): FineMats => ({ fang: {}, hide: {}, core: {} });
const STOCKS: Record<string, { mats: Mats; fine: FineMats }> = {
  普通だけ: { mats: { fang: 2, hide: 3, core: 2 }, fine: none() },
  変わり種だけ: { mats: { fang: 0, hide: 0, core: 0 }, fine: { fang: { sharp: 1 }, hide: { sharp: 1, hard: 1 }, core: { heal: 2 } } },
  混在: { mats: { fang: 1, hide: 2, core: 0 }, fine: { fang: { burst: 1 }, hide: { sharp: 1 }, core: { thorn: 1 } } },
  '1つずつ': { mats: { fang: 1, hide: 1, core: 0 }, fine: { ...none(), core: { hard: 1 } } },
};

/** 減った装備、減っていない装備、壊れた装備、合成できない装備、壺がそろった小釜 */
function state(core3: number, brewed: boolean, stew: number, full: boolean, stock: keyof typeof STOCKS): Run {
  const r = camp({}, Array<RelicId>(core3).fill('core3'), PLAIN, stew);
  Object.assign(r, structuredClone(STOCKS[stock]));
  r.brew = brewed ? { atk: 4 } : null;
  r.heroes[0]!.hp = 20;
  const kinds = stew > 3 ? (['sword', 'shield', 'tonic', 'flint', 'oddJar', 'wand'] as const) : (['sword', 'shield', 'tonic', 'flint', 'flame', 'wand'] as const);
  r.gear = kinds.slice(0, full ? 6 : 5).map((k) => makeGear(r, k, false));
  r.gear[0]!.d = 1;
  r.gear[0]!.plus = { thorns: 1 };
  r.gear[1]!.d = 0;
  r.gear[4]!.d = 1;
  // 上限の近くと、上限を超えた装備
  r.gear[0]!.max = r.tune.maxD - 1;
  r.gear[4]!.max = r.tune.maxD + 3;
  return r;
}

const states = [0, 1, 2].flatMap((core3) =>
  [false, true].flatMap((brewed) =>
    (brewed ? [4, 7] : [3, 4, 7]).flatMap((stew) =>
      [false, true].flatMap((full) =>
        Object.keys(STOCKS)
          .filter((s) => stew > 3 || s === '普通だけ')
          .map((stock) => [`丸煮${core3} ${brewed ? '飲んだ後' : '飲む前'} 煮会${stew} ${full ? '満杯' : '空きあり'} ${stock}`, () => state(core3, brewed, stew, full, stock)] as const),
      ),
    ),
  ),
);

/** 手元の素材の種類。普通の物は trait がない */
const kinds = (r: Run): Picked[] =>
  MAT_IDS.flatMap((mat) => [undefined, ...TRAIT_IDS].filter((trait) => leftOf(r, [], mat, trait) > 0).map((trait): Picked => (trait ? { mat, trait } : { mat })));

/** 画面の押せる札だけをたどってできる、素材の入れ方の全部 */
function pickable(r: Run): Picked[][] {
  const add = (picked: Picked[]): Picked[][] => kinds(r).filter((p) => canAdd(r, picked, p.mat) && leftOf(r, picked, p.mat, p.trait) > 0).map((p) => [...picked, p]);
  const one = add([]);
  return [...one, ...one.flatMap(add)];
}

/** 順番だけが違う行動を、同じ物とみなす */
function keyOf(a: Action): string {
  if (a.type === 'repair' || a.type === 'reforge') return [a.type, a.gearId, a.mat, ...[...(a.traits ?? [])].sort()].join(' ');
  if (a.type === 'craft' || a.type === 'mix' || a.type === 'drink')
    return [a.type, a.type === 'mix' ? a.gearId : a.type === 'craft' ? a.replaceId : '', ...[`${a.a}*${a.traitA ?? ''}`, `${a.b}*${a.traitB ?? ''}`].sort()].join(' ');
  throw new Error(a.type);
}

/** ルールの上で実行できる行動の全部。act() に1つずつ試させる */
function legal(r: Run): Set<string> {
  const all: Action[] = [];
  const ids = r.gear.map((g) => g.id);
  for (const mat of MAT_IDS) {
    const own = Object.keys(r.fine[mat]) as TraitId[];
    const lists = [[], ...own.map((x) => [x]), ...own.flatMap((x) => own.map((y) => [x, y])), ...own.map((x) => [x, x, x])];
    for (const gearId of ids) for (const traits of lists) all.push({ type: 'repair', mat, gearId, traits }, { type: 'reforge', mat, gearId, traits });
  }
  const list = kinds(r);
  const replace = r.gear.length < 6 ? [undefined] : ids;
  for (const { mat: a, trait: traitA } of list)
    for (const { mat: b, trait: traitB } of list) {
      const pair = { a, b, traitA, traitB };
      all.push({ type: 'drink', ...pair }, ...replace.map((replaceId): Action => ({ type: 'craft', ...pair, replaceId })), ...ids.map((gearId): Action => ({ type: 'mix', ...pair, gearId })));
    }
  const keys = new Map(all.map((a) => [keyOf(a), a]));
  return new Set([...keys].filter(([, a]) => act(structuredClone(r), a)).map(([k]) => k));
}

describe.each(states)('小釜：%s', (_, make) => {
  test('手元に残りがあれば、2つまで必ず入る', () => {
    const r = make();
    for (const a of kinds(r)) {
      expect(canAdd(r, [], a.mat)).toBe(true);
      for (const mat of MAT_IDS) expect(canAdd(r, [a], mat), `${a.mat}*${a.trait ?? ''} の次に ${mat}`).toBe(leftAll(r, [a], mat) > 0);
      expect(canAdd(r, [a, a], a.mat)).toBe(false);
    }
  });

  test('出たボタンは必ず実行でき、減る素材と装備は見本と同じ。できることは全部出る', () => {
    const r = make();
    const offered = new Set<string>();
    for (const picked of pickable(r))
      for (const gear of [undefined, ...r.gear])
        for (const c of choicesOf(r, picked, gear)) {
          const key = keyOf(c.action);
          offered.add(key);
          const after = structuredClone(r);
          const events = act(after, c.action);
          expect(events, key).not.toBeNull();
          expect((events ?? []).reduce((n, e) => n + (e.type === 'heal' ? e.amount : 0), 0), `${key} の回復`).toBe(Math.min(c.heal ?? 0, r.heroes[0]!.max - r.heroes[0]!.hp));
          // 使う物は、入れた物の中から選ばれている
          const rest = [...picked];
          for (const u of c.used) rest.splice(rest.findIndex((p) => p === u), 1);
          expect(rest.length, key).toBe(picked.length - c.used.length);
          for (const { mat, trait } of kinds(r)) expect(leftOf(after, [], mat, trait), `${key} の後の ${mat}*${trait ?? ''}`).toBe(leftOf(r, c.used, mat, trait));
          if (!c.next) continue;
          const made = c.action.type === 'craft' ? after.gear.find((g) => g.id === after.nextId)! : after.gear.find((g) => g.id === gear!.id)!;
          expect({ ...made, id: 0 }, key).toEqual({ ...c.next, id: 0 });
        }
    expect([...offered].sort()).toEqual([...legal(r)].sort());
  });
});

/** 変わり種を区別しない、行動の名前 */
const rough = (a: Action): string | null =>
  a.type === 'repair' || a.type === 'reforge' ? `${a.type} ${a.gearId} ${a.mat}` : a.type === 'mix' ? `mix ${a.gearId} ${[a.a, a.b].sort().join()}` : null;

describe.each(states)('装備から引く：%s', (_, make) => {
  test('素材が足りている札は、ルールでできることとちょうど同じ。見本も素材の数も合う', () => {
    const r = make();
    const before = structuredClone(r);
    const all: Action[] = [];
    for (const { id: gearId } of r.gear) {
      for (const mat of MAT_IDS) {
        // 変わり種しかない時は、性質を付けないと実行できない
        const own = Object.entries(r.fine[mat]).flatMap(([x, n]) => Array<TraitId>(n).fill(x as TraitId));
        for (const traits of [[], own.slice(0, 1), own.slice(0, 2)]) all.push({ type: 'repair', mat, gearId, traits }, { type: 'reforge', mat, gearId, traits });
      }
      for (const a of kinds(r)) for (const b of kinds(r)) all.push({ type: 'mix', a: a.mat, b: b.mat, traitA: a.trait, traitB: b.trait, gearId });
    }
    const can = new Set(all.filter((a) => act(structuredClone(r), a)).map(rough));
    const offered = new Set<string | null>();
    for (const g of r.gear)
      for (const p of plansFor(r, g)) {
        const choice = choicesOf(r, p.picked, g).find((c) => c.id === p.id);
        if (p.short.length) {
          expect(p.short.every((x) => x.have < x.need)).toBe(true);
          continue;
        }
        for (const x of p.picked) expect(leftOf(r, p.picked, x.mat, x.trait)).toBeGreaterThanOrEqual(0);
        expect(choice?.next).toEqual(p.next);
        const key = rough(choice!.action);
        expect(offered.has(key)).toBe(false);
        offered.add(key);
        expect(act(structuredClone(r), choice!.action), key!).not.toBeNull();
      }
    expect([...offered].sort()).toEqual([...can].sort());
    expect(r).toEqual(before);
  });
});

test('装備から引く：普通の素材から使い、足りない素材は数を返す', () => {
  const r = camp({ fang: 1, hide: 1 }, [], PLAIN, 4);
  r.fine.fang = { sharp: 2 };
  const g = r.gear[0]!;
  g.d = 1;
  const plans = plansFor(r, g);
  expect(plans.map((p) => `${p.id} ${p.mats.join('+')}`)).toEqual(['repair fang', 'reforge hide', 'reforge core', ...['fang+hide', 'fang+core', 'hide+core'].map((x) => `mix ${x}`)]);
  expect(plans[0]!.picked).toEqual([{ mat: 'fang' }, { mat: 'fang', trait: 'sharp' }]);
  expect(plans[1]!.short).toEqual([{ mat: 'hide', have: 1, need: 2 }]);
  expect(plans[3]!.short).toEqual([]);
  g.d = g.max;
  expect(plansFor(r, g).map((p) => p.id)).toEqual(['reforge', 'reforge']);
});

describe('心臓の丸煮と、同じ系統の2つ目', () => {
  const hide = (trait?: TraitId): Picked => (trait ? { mat: 'hide', trait } : { mat: 'hide' });
  /** 鋭い皮、硬い皮、普通の皮を1つずつ持つ */
  const start = () => {
    const r = camp({ fang: 1, hide: 1, core: 1 }, ['core3'], PLAIN, 4);
    r.fine.hide = { sharp: 1, hard: 1 };
    r.gear[2]!.d = 1;
    return r;
  };

  test('煮汁を飲んだ後でも、2つ目が入り、作成もできる', () => {
    const r = start();
    expect(act(r, { type: 'drink', a: 'fang', b: 'core' })).not.toBeNull();
    expect(canAdd(r, [hide('sharp')], 'hide')).toBe(true);
    r.mats.core = 1;
    expect(choicesOf(r, [hide('sharp'), { mat: 'core' }]).map((c) => c.id)).toEqual(['craft']);
  });

  test('煮汁を飲み、怪しい鍋へ寄った後でも、2つ目が入る', () => {
    const r = start();
    act(r, { type: 'drink', a: 'fang', b: 'core' });
    r.road = [{ event: 'oddPot' }, { event: 'spring' }];
    act(r, { type: 'leaveCamp' });
    act(r, { type: 'chooseRoad', i: 0 });
    expect(act(r, { type: 'chooseEvent', option: 'taste' })).not.toBeNull();
    expect([r.phase, r.brew !== null]).toEqual(['camp', true]);
    expect(haveMat(r, 'hide')).toBeGreaterThanOrEqual(3);
    expect(canAdd(r, [hide('sharp')], 'hide')).toBe(true);
  });

  test('変わり種2つなら両方の補正が付き、Lvと最大耐久は1つの時と同じ', () => {
    const r = start();
    const g = r.gear[2]!;
    const [one] = choicesOf(r, [hide('sharp')], g);
    const [two] = choicesOf(r, [hide('sharp'), hide('hard')], g);
    expect([two!.next!.lv, two!.next!.max]).toEqual([one!.next!.lv, one!.next!.max]);
    act(r, two!.action);
    expect(g.plus).toEqual({ atk: 3, block: 3 });
    expect([r.fine.hide, r.mats.hide]).toEqual([{}, 1]);
  });

  test('普通の2つ目は残る。順番によらず変わり種を使う', () => {
    for (const picked of [[hide(), hide('sharp')], [hide('sharp'), hide()]]) {
      const r = start();
      act(r, choicesOf(r, picked, r.gear[2])[0]!.action);
      expect([r.gear[2]!.plus, r.mats.hide, r.fine.hide]).toEqual([{ atk: 3 }, 1, { hard: 1 }]);
    }
  });

  test('壺には補正が付かないので、普通の方を1つだけ使う', () => {
    const r = start();
    const jar = makeGear(r, 'oddJar', false);
    jar.d = 0;
    r.gear.push(jar);
    act(r, choicesOf(r, [hide('sharp'), hide()], jar)[0]!.action);
    expect([jar.d, r.mats.hide, r.fine.hide]).toEqual([jar.max, 0, { sharp: 1, hard: 1 }]);
    expect(act(r, { type: 'repair', mat: 'hide', gearId: jar.id, traits: ['sharp', 'hard'] })).toBeNull();
  });
});
