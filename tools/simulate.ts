/**
 * 自動プレイで勝率などを測る。狩り1回と、煮（3回の狩り）の通しの両方。
 * 使い方：npm run simulate -- [回数] [変える数値のJSON]
 * 例：npm run simulate -- 200 '{"fights":5,"gear":{"flame":{"atk":9}}}'
 * JSON はデバッグ画面の「値をコピー」と同じ形。書かなかった項目は初期値になる。
 */
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { alive } from '../src/core/battle.ts';
import { canRepair, gearFull, newDurability, repairCost } from '../src/core/camp.ts';
import { potMats, relicOf } from '../src/core/cauldron.ts';
import { recipeOf, type GearId } from '../src/core/data/gear.ts';
import type { RelicId } from '../src/core/data/relics.ts';
import { readTune } from '../src/core/data/tune.ts';
import { emptyProgress, STEWS, settle } from '../src/core/progress.ts';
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
      const add = newDurability(r, k, true) * val(k) - 2 * hold;
      if (!gearFull(r)) consider(add, { type: 'craft', a, b });
      else for (const g of r.gear) consider(add - g.d * val(g.k), { type: 'craft', a, b, replaceId: g.id });
    }
  if (p.repair)
    for (const mat of MAT_IDS)
      for (const g of r.gear)
        if (canRepair(r, mat, g))
          consider((g.max + r.tune.repairBonus - g.d) * val(g.k) - repairCost(r) * hold, { type: 'repair', mat, gearId: g.id });
  return best;
}

/** 1回の狩りの結果 */
interface Hunt {
  win: boolean;
  hp: number;
  turns: number;
  repair: number;
  broke: number;
  pot: number;
  made: Record<'spike' | 'flame' | 'tonic', number>;
}

const tune = readTune(JSON.parse(process.argv[3] ?? '{}'));

function play(seed: number, p: Policy, relics: readonly RelicId[], stew: number): [Run, Hunt] {
  const r = newRun(seed, relics, tune, stew);
  const made = { spike: 0, flame: 0, tonic: 0 };
  while (r.phase !== 'pot') {
    const a = r.phase === 'battle' ? search(r, p, 3)[1]! : (campMove(r, p) ?? { type: 'leaveCamp' });
    const events = act(r, a);
    if (!events) throw new Error(`できない行動：${JSON.stringify(a)}`);
    for (const e of events) if (e.type === 'crafted') made[e.k as keyof typeof made]++;
  }
  const { turns, repair, broke } = r.stats;
  return [r, { win: r.win, hp: r.heroes[0]!.hp, turns, repair, broke, pot: relicOf(potMats(r), tune)?.count ?? 0, made }];
}

/** 続けて stews 回狩る。レリックは手に入れた順に3つまで使う */
function playStew(seed: number, p: Policy, stews: number): Hunt[] {
  const progress = emptyProgress();
  return Array.from({ length: stews }, (_, i) => {
    const [run, hunt] = play(seed * STEWS + i, p, progress.course.equipped, i + 1);
    settle(progress, run);
    return hunt;
  });
}

interface Job {
  policy: Policy;
  from: number;
  n: number;
  stews: number;
}

if (!isMainThread) {
  const { policy, from, n, stews } = workerData as Job;
  parentPort!.postMessage(Array.from({ length: n }, (_, i) => playStew((from + i) * 7919 + 1, policy, stews)));
} else await main();

async function main(): Promise<void> {
  const N = Number(process.argv[2] ?? 1000);
  // 画面や他の作業のために、CPUの半分は空けておく
  let free = Math.max(1, Math.floor(availableParallelism() / 2));
  const waiting: (() => void)[] = [];
  const work = async (job: Job): Promise<Hunt[][]> => {
    if (free > 0) free--;
    else await new Promise<void>((go) => waiting.push(go));
    try {
      return await new Promise((done, fail) => {
        new Worker(new URL(import.meta.url), { workerData: job, argv: process.argv.slice(2) }).once('message', done).once('error', fail);
      });
    } finally {
      const next = waiting.shift();
      if (next) next();
      else free++;
    }
  };
  const many = async (policy: Policy, from: number, n: number, stews: number): Promise<Hunt[][]> => {
    const size = 50;
    const jobs = Array.from({ length: Math.ceil(n / size) }, (_, i) => work({ policy, from: from + i * size, n: Math.min(size, n - i * size), stews }));
    return (await Promise.all(jobs)).flat();
  };

  const policies: [string, Omit<Policy, 'hold'>][] = [
    ['火力だけ、生成だけ', { guard: false, repair: false }],
    ['火力だけ、修繕も', { guard: false, repair: true }],
    ['守りも、生成だけ', { guard: true, repair: false }],
    ['守りも、修繕も', { guard: true, repair: true }],
  ];
  const avg = (list: Hunt[], f: (h: Hunt) => number) => (list.length ? list.reduce((s, h) => s + f(h), 0) / list.length : 0);
  const rate = (list: Hunt[]) => avg(list, (h) => Number(h.win));
  const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

  const rows = await Promise.all(
    policies.map(async ([name, base]) => {
      // 素材の取っておき方は、本番とは別のシードで、1周目の勝率が一番良いものを選ぶ
      const tried = await Promise.all(
        [0, 5, 10, 15].map(async (hold) => {
          const hunts = (await many({ ...base, hold }, 1e6, Math.ceil(N / 4), 1)).flat();
          return { hold, s: rate(hunts) * 100 + avg(hunts, (h) => h.hp) / 10 };
        }),
      );
      const { hold } = tried.sort((a, b) => b.s - a.s)[0]!;
      return { name, hold, stews: await many({ ...base, hold }, 0, N, STEWS) };
    }),
  );

  console.log(`各${N}煮。変えた数値：${process.argv[3] ?? 'なし'}\n`);
  console.log('1周目（レリックなし）\n');
  console.log('| 打ち方 | 勝率 | 平均ターン | 修繕 | 棘の盾 | 炎の剣 | 癒しの壺 | 壊れた | 勝った時の残り体力 | 大釜の素材 |');
  console.log('|---|---|---|---|---|---|---|---|---|---|');
  for (const { name, stews } of rows) {
    const first = stews.map((s) => s[0]!);
    const f = (g: (h: Hunt) => number, list = first) => avg(list, g).toFixed(1);
    const made = (['spike', 'flame', 'tonic'] as const).map((k) => f((h) => h.made[k])).join(' | ');
    console.log(
      `| ${name} | ${pct(rate(first))} | ${f((h) => h.turns)} | ${f((h) => h.repair)} | ${made} | ${f((h) => h.broke)} | ${f((h) => h.hp, first.filter((h) => h.win))} | ${f((h) => h.pot)} |`,
    );
  }
  console.log('\n煮の通し\n');
  console.log('| 打ち方 | 1周目 | 2周目 | 3周目 | 3連勝 | 平均ターンの合計 |');
  console.log('|---|---|---|---|---|---|');
  for (const { name, stews } of rows) {
    const rates = Array.from({ length: STEWS }, (_, i) => pct(rate(stews.map((s) => s[i]!)))).join(' | ');
    const all = stews.filter((s) => s.every((h) => h.win)).length / N;
    const turns = stews.reduce((s, x) => s + x.reduce((t, h) => t + h.turns, 0), 0) / N;
    console.log(`| ${name} | ${rates} | ${pct(all)} | ${turns.toFixed(0)} |`);
  }
}
