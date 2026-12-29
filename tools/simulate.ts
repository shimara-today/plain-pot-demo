/**
 * 自動プレイで勝率などを測る。
 * 使い方：npm run simulate -- [回数] [狩人の体力]
 * 普通の体力では勝率が100%に近く差が出ないので、体力を半分にした条件でも比べる。
 */
import { alive } from '../src/core/battle.ts';
import { canRepair, gearFull, makeGear, repairCost } from '../src/core/camp.ts';
import { potMats, relicOf } from '../src/core/cauldron.ts';
import { recipeOf, REPAIR_BONUS, type GearId } from '../src/core/data/gear.ts';
import { HERO_HP } from '../src/core/data/levels.ts';
import { act, newRun } from '../src/core/run.ts';
import { MAT_IDS, type Action, type Run } from '../src/core/types.ts';

interface Policy {
  /** 守りだけの装備（盾）を使う */
  guard: boolean;
  /** 修繕を使う */
  repair: boolean;
  /** 素材1個を先に取っておく値打ち。装備の得がこれを上回るときだけ使う */
  hold: number;
}

/** 装備の耐久1あたりの値打ち（自動プレイの目安） */
const VALUE: Record<GearId, number> = { sword: 6, shield: 6, wand: 5, spike: 9, flame: 12, tonic: 9, fist: 0 };

const clone = (r: Run): Run => ({
  ...r,
  mats: { ...r.mats },
  gear: r.gear.map((g) => ({ ...g })),
  heroes: r.heroes.map((h) => ({ ...h })),
  battle: r.battle && { ...r.battle, enemies: r.battle.enemies.map((e) => ({ ...e })) },
  stats: { ...r.stats },
});

const gearValue = (r: Run, p: Policy): number =>
  r.gear.reduce((s, g) => s + g.d * (g.k === 'shield' && !p.guard ? 0 : VALUE[g.k]), 0);

function battleMoves(r: Run, p: Policy): Action[] {
  const out: Action[] = [];
  const targets = alive(r.battle!);
  const seen = new Set<string>();
  for (const g of [...r.gear, { id: 0, k: 'fist' as GearId, d: 1 }]) {
    const key = `${g.k}${g.d}`;
    if (g.d <= 0 || seen.has(key) || (g.k === 'shield' && !p.guard)) continue;
    seen.add(key);
    const aimed = g.k !== 'shield' && g.k !== 'wand' && g.k !== 'tonic';
    for (const t of aimed ? targets : targets.slice(0, 1)) out.push({ type: 'useGear', gearId: g.id, targetId: t.id });
  }
  return out;
}

function score(r: Run, p: Policy): number {
  if (r.phase === 'pot' && !r.win) return -1e6;
  const foes = r.phase === 'battle' ? alive(r.battle!).reduce((s, e) => s + e.hp + 6, 0) : 0;
  return r.heroes[0]!.hp * 1.5 - foes * 1.5 + gearValue(r, p) * 0.6;
}

function search(r: Run, p: Policy, depth: number): [number, Action | null] {
  if (r.phase !== 'battle' || !depth) return [score(r, p), null];
  let best: [number, Action | null] = [-Infinity, null];
  for (const a of battleMoves(r, p)) {
    const n = clone(r);
    act(n, a);
    const s = search(n, p, depth - 1)[0];
    if (s > best[0]) best = [s, a];
  }
  return best;
}

/** 装備の値打ちが一番増える使い方を選ぶ。増えなければ null */
function campMove(r: Run, p: Policy): Action | null {
  let best: Action | null = null;
  // 最後の戦いの前は、取っておく意味がない
  const hold = r.fight >= r.path.length - 1 ? 0 : p.hold;
  let gain = 0;
  const consider = (g: number, a: Action) => {
    if (g > gain) [gain, best] = [g, a];
  };
  const val = (k: GearId) => (k === 'shield' && !p.guard ? 0 : VALUE[k]);
  for (const a of MAT_IDS)
    for (const b of MAT_IDS) {
      const k = recipeOf(a, b);
      if (!k || a > b || !r.mats[a] || !r.mats[b]) continue;
      const add = makeGear({ ...r }, k, true).max * val(k) - 2 * hold;
      if (!gearFull(r)) consider(add, { type: 'craft', a, b });
      else for (const g of r.gear) consider(add - g.d * val(g.k), { type: 'craft', a, b, replaceId: g.id });
    }
  if (p.repair)
    for (const mat of MAT_IDS)
      for (const g of r.gear)
        if (canRepair(r, mat, g))
          consider((g.max + REPAIR_BONUS - g.d) * val(g.k) - repairCost(r) * hold, { type: 'repair', mat, gearId: g.id });
  return best;
}

function play(seed: number, p: Policy): Run {
  const r = newRun(seed, []);
  Object.assign(r.heroes[0]!, { hp: HP, max: HP });
  while (r.phase !== 'pot') {
    const a = r.phase === 'battle' ? search(r, p, 3)[1]! : (campMove(r, p) ?? { type: 'leaveCamp' });
    if (!act(r, a)) throw new Error(`できない行動：${JSON.stringify(a)}`);
  }
  return r;
}

const N = Number(process.argv[2] ?? 1000);
const HP = Number(process.argv[3] ?? HERO_HP);
const policies: [string, Omit<Policy, 'hold'>][] = [
  ['火力だけ、生成だけ', { guard: false, repair: false }],
  ['火力だけ、修繕も', { guard: false, repair: true }],
  ['守りも、生成だけ', { guard: true, repair: false }],
  ['守りも、修繕も', { guard: true, repair: true }],
];
const avg = (runs: Run[], f: (r: Run) => number) => (runs.length ? runs.reduce((s, r) => s + f(r), 0) / runs.length : 0);
const winRate = (runs: Run[]) => avg(runs, (r) => Number(r.win));
const series = (n: number, from: number, p: Policy) => Array.from({ length: n }, (_, i) => play((from + i) * 7919 + 1, p));

console.log(`体力${HP}、各${N}回\n`);
console.log('| 打ち方 | 勝率 | 平均ターン | 修繕 | 生成 | 壊れた | 勝った時の残り体力 | 大釜の素材 |');
console.log('|---|---|---|---|---|---|---|---|');
for (const [name, base] of policies) {
  // 素材の取っておき方は、本番とは別のシードで一番良いものを選ぶ
  const hold = [0, 5, 10, 15]
    .map((h) => ({ h, runs: series(Math.ceil(N / 4), 1e6, { ...base, hold: h }) }))
    .map(({ h, runs }) => ({ h, s: winRate(runs) * 100 + avg(runs, (r) => r.heroes[0]!.hp) / 10 }))
    .sort((a, b) => b.s - a.s)[0]!.h;
  const runs = series(N, 0, { ...base, hold });
  const f = (g: (r: Run) => number, list = runs) => avg(list, g).toFixed(1);
  console.log(
    `| ${name} | ${(winRate(runs) * 100).toFixed(1)}% | ${f((r) => r.stats.turns)} | ${f((r) => r.stats.repair)} | ${f((r) => r.stats.craft)} | ${f((r) => r.stats.broke)} | ${f((r) => r.heroes[0]!.hp, runs.filter((r) => r.win))} | ${f((r) => relicOf(potMats(r))?.count ?? 0)} |`,
  );
}
