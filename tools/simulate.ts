/**
 * 自動プレイで勝率などを測る。コース（3煮）を通しで遊ぶ。
 * 使い方：npm run simulate -- [回数] [変える数値のJSON] [quick]
 * 例：npm run simulate -- 300 '{"fights":5,"gear":{"flame":{"atk":9}}}'
 * 回数は、流儀1つあたりのコース数。JSON はデバッグ画面の「値をコピー」と同じ形。書かなかった項目は初期値になる。
 * quick を付けると、上手い打ち方の流儀ごとの勝率だけを出す（数値の当たりを探す時に使う）。
 */
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { alive } from '../src/core/battle.ts';
import { afterReforge, canRepair, gearFull, newDurability, reforgeOf, releaseHeal, repairCost } from '../src/core/camp.ts';
import { potMats, relicOf } from '../src/core/cauldron.ts';
import { GEAR_IDS, recipeOf, REFORGE, type GearId } from '../src/core/data/gear.ts';
import type { RelicId } from '../src/core/data/relics.ts';
import { STYLE_IDS, type StyleId } from '../src/core/data/styles.ts';
import { readTune } from '../src/core/data/tune.ts';
import { carried, carryCount, emptyProgress, missingAfterRest, STEWS, settle } from '../src/core/progress.ts';
import { act, newRun, type Start } from '../src/core/run.ts';
import { gearNumbers } from '../src/core/style.ts';
import { MAT_IDS, type Action, type Gear, type Run } from '../src/core/types.ts';

interface Policy {
  /** 守りだけの装備（盾など）を使う */
  guard: boolean;
  /** 鍛錬する */
  repair: boolean;
  /** 合成する */
  reforge: boolean;
  /** 素材1個を先に取っておく値打ち。装備の得がこれを上回るときだけ使う */
  hold: number;
}

const tune = readTune(JSON.parse(process.argv[3] ?? '{}'));

/** 装備の耐久1あたりの値打ち（自動プレイの目安） */
function value(r: Run, p: Policy, k: GearId): number {
  const n = gearNumbers(r.tune, r.style, k);
  if (k === 'fist' || (!p.guard && !n.atk && !n.all && !n.heal)) return 0;
  const drain = r.style === 'blood' && (n.atk || n.all) ? r.tune.style.bloodHeal : 0;
  return n.atk + n.all * 1.25 + n.block * 0.75 + (n.heal + drain) * 0.85 + n.thorns * 2;
}

/** 残り耐久 d の装備の値打ち。散り際の流儀は、最後の一振りが大きい */
const worth = (r: Run, p: Policy, k: GearId, d: number): number => (d > 0 ? (d + (r.style === 'last' ? r.tune.style.lastMult - 1 : 0)) * value(r, p, k) : 0);

const clone = (r: Run): Run => ({
  ...r,
  mats: { ...r.mats },
  gear: r.gear.map((g) => ({ ...g })),
  heroes: r.heroes.map((h) => ({ ...h })),
  battle: r.battle && { ...r.battle, enemies: r.battle.enemies.map((e) => ({ ...e })) },
  stats: { ...r.stats },
});

function battleMoves(r: Run, p: Policy): Action[] {
  const out: Action[] = [];
  const targets = alive(r.battle!);
  const seen = new Set<string>();
  for (const g of [...r.gear, { id: 0, k: 'fist' as GearId, d: 1 }]) {
    const key = `${g.k}${g.d}`;
    if (g.d <= 0 || seen.has(key) || (g.k !== 'fist' && !value(r, p, g.k))) continue;
    seen.add(key);
    const aimed = gearNumbers(r.tune, r.style, g.k).atk > 0;
    for (const t of aimed ? targets : targets.slice(0, 1)) out.push({ type: 'useGear', gearId: g.id, targetId: t.id });
  }
  return out;
}

function score(r: Run, p: Policy): number {
  if (r.phase === 'pot' && !r.win) return -1e6;
  const hero = r.heroes[0]!;
  const fighting = r.phase === 'battle';
  const foes = fighting ? alive(r.battle!).reduce((s, e) => s + e.hp + 6, 0) : 0;
  const gear = r.gear.reduce((s, g) => s + worth(r, p, g.k, g.d), 0);
  // トゲは戦の間ずっと効くので、読み切れない先の分を足す
  return hero.hp * 1.5 - foes * 1.5 + gear * 0.6 + (fighting ? hero.thorns * 2 : 0);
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
  for (const a of MAT_IDS)
    for (const b of MAT_IDS) {
      const k = recipeOf(a, b);
      if (!k || a > b || !r.mats[a] || !r.mats[b]) continue;
      const add = worth(r, p, k, newDurability(r, k, true)) - 2 * hold;
      if (!gearFull(r)) consider(add, { type: 'craft', a, b });
      // 回復は、体力1が装備の値打ち2くらい
      else for (const g of r.gear) consider(add - worth(r, p, g.k, g.d) + releaseHeal(r, g) * 2, { type: 'craft', a, b, replaceId: g.id });
    }
  for (const mat of MAT_IDS)
    for (const g of r.gear) {
      const cost = repairCost(r) * hold;
      if (p.repair && canRepair(r, mat, g)) {
        const max = g.max + r.tune.repairBonus + (r.style === 'smith' ? r.tune.style.smithBonus : 0);
        consider(worth(r, p, g.k, max) - worth(r, p, g.k, g.d) - cost, { type: 'repair', mat, gearId: g.id });
      }
      const k = p.reforge && reforgeOf(r, mat, g);
      if (k) consider(worth(r, p, k, afterReforge(r, g, k, mat).max) - worth(r, p, g.k, g.d) - cost, { type: 'reforge', mat, gearId: g.id });
    }
  return best;
}

/** 1煮の結果 */
interface Stew {
  win: boolean;
  hp: number;
  turns: number;
  repair: number;
  reforge: number;
  craft: number;
  broke: number;
  pot: number;
  /** 作った装備と、合成でできた装備 */
  made: GearId[];
}

function play(seed: number, p: Policy, relics: readonly RelicId[], stew: number, start: Start): [Run, Stew] {
  const r = newRun(seed, relics, tune, stew, start);
  const made: GearId[] = [];
  while (r.phase !== 'pot') {
    const a = r.phase === 'battle' ? search(r, p, 3)[1]! : (campMove(r, p) ?? { type: 'leaveCamp' });
    const events = act(r, a);
    if (!events) throw new Error(`できない行動：${JSON.stringify(a)}`);
    for (const e of events) if (e.type === 'crafted' || e.type === 'reforged') made.push(e.k);
  }
  const { turns, repair, reforge, craft, broke } = r.stats;
  return [r, { win: r.win, hp: r.heroes[0]!.hp, turns, repair, reforge, craft, broke, pot: relicOf(potMats(r), tune)?.count ?? 0, made }];
}

/** 続けて stews 煮。煮物は手に入れた順に3つまで使う。引き継ぐ装備は、値打ちの高い順 */
function playCourse(seed: number, p: Policy, style: StyleId, stews: number): Stew[] {
  const progress = emptyProgress();
  const { course } = progress;
  course.style = style;
  let last: Run | null = null;
  return Array.from({ length: stews }, (_, i) => {
    const prev = last;
    const rank = (g: Gear) => worth(prev!, p, g.k, g.d) * 100 + worth(prev!, p, g.k, g.max);
    const ids = prev ? [...course.chest].sort((a, b) => rank(b) - rank(a)).slice(0, carryCount(course, tune)).map((g) => g.id) : [];
    const [run, result] = play(seed * STEWS + i, p, course.equipped, i + 1, {
      style,
      missing: missingAfterRest(course.lost, tune),
      carried: carried(course, tune, ids),
    });
    settle(progress, run);
    last = run;
    return result;
  });
}

interface Job {
  policy: Policy;
  style: StyleId;
  from: number;
  n: number;
  stews: number;
}

if (!isMainThread) {
  const { policy, style, from, n, stews } = workerData as Job;
  parentPort!.postMessage(Array.from({ length: n }, (_, i) => playCourse((from + i) * 7919 + 1, policy, style, stews)));
} else await main();

async function main(): Promise<void> {
  const N = Number(process.argv[2] ?? 500);
  // 画面や他の作業のために、CPUの半分は空けておく
  let free = Math.max(1, Math.floor(availableParallelism() / 2));
  const waiting: (() => void)[] = [];
  const work = async (job: Job): Promise<Stew[][]> => {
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
  const many = async (policy: Policy, style: StyleId, from: number, n: number, stews: number): Promise<Stew[][]> => {
    const size = 25;
    const jobs = Array.from({ length: Math.ceil(n / size) }, (_, i) => work({ policy, style, from: from + i * size, n: Math.min(size, n - i * size), stews }));
    return (await Promise.all(jobs)).flat();
  };

  const avg = <T>(list: T[], f: (x: T) => number) => (list.length ? list.reduce((s, x) => s + f(x), 0) / list.length : 0);
  const rate = (list: Stew[]) => avg(list, (h) => Number(h.win));
  const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
  const rates = (courses: Stew[][]) => [
    ...Array.from({ length: STEWS }, (_, i) => pct(rate(courses.map((c) => c[i]!)))),
    pct(avg(courses, (c) => Number(c.every((h) => h.win)))),
  ];

  /** 素材の取っておき方は、本番とは別のシードで、1煮目の成績が一番良いものを選ぶ */
  const run = async (base: Omit<Policy, 'hold'>, style: StyleId, n: number) => {
    const tried = await Promise.all(
      [0, 5, 10, 15].map(async (hold) => {
        const stews = (await many({ ...base, hold }, style, 1e6, Math.max(25, Math.ceil(n / 4)), 1)).flat();
        return { hold, s: rate(stews) * 100 + avg(stews, (h) => h.hp) / 10 };
      }),
    );
    const { hold } = tried.sort((a, b) => b.s - a.s)[0]!;
    return many({ ...base, hold }, style, 0, n, STEWS);
  };
  const perStyle = (base: Omit<Policy, 'hold'>, n: number) => Promise.all(STYLE_IDS.map((style) => run(base, style, n)));

  const BEST = '守りも、鍛錬、合成も';
  const others: [string, Omit<Policy, 'hold'>][] = [
    ['火力だけ、作成だけ', { guard: false, repair: false, reforge: false }],
    ['火力だけ、鍛錬、合成も', { guard: false, repair: true, reforge: true }],
    ['守りも、鍛錬も', { guard: true, repair: true, reforge: false }],
  ];
  const best = await perStyle({ guard: true, repair: true, reforge: true }, N);
  if (process.argv[4] === 'quick') {
    const line = (courses: Stew[][]) => rates(courses).join(' ');
    console.log(`全体 ${line(best.flat())}｜${STYLE_IDS.map((style, i) => `${style} ${line(best[i]!)}`).join('｜')}`);
    return;
  }
  const rows: [string, Stew[][]][] = [];
  for (const [name, base] of others) rows.push([name, (await perStyle(base, Math.ceil(N / 4))).flat()]);
  rows.push([BEST, best.flat()]);

  console.log(`流儀1つあたり${N}コース（比較の打ち方は${Math.ceil(N / 4)}コース）。変えた数値：${process.argv[3] ?? 'なし'}\n`);
  console.log('打ち方の比較（6つの流儀を同じ数ずつ）\n');
  console.log('| 打ち方 | 1煮目 | 2煮目 | 3煮目 | 3連勝 | 平均ターンの合計 |');
  console.log('|---|---|---|---|---|---|');
  for (const [name, courses] of rows) {
    const turns = avg(courses, (c) => c.reduce((s, h) => s + h.turns, 0));
    console.log(`| ${name} | ${rates(courses).join(' | ')} | ${turns.toFixed(0)} |`);
  }

  console.log(`\n流儀ごと（${BEST}）\n`);
  console.log('| 流儀 | 1煮目 | 2煮目 | 3煮目 | 3連勝 | 1煮のターン | 鍛錬 | 合成 | 作成 | 壊れた | 勝った時の残り体力 | 大釜の素材 |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|---|');
  STYLE_IDS.forEach((style, i) => {
    const all = best[i]!.flat();
    const f = (g: (h: Stew) => number, list = all) => avg(list, g).toFixed(1);
    const cols = [f((h) => h.turns), f((h) => h.repair), f((h) => h.reforge), f((h) => h.craft), f((h) => h.broke), f((h) => h.hp, all.filter((h) => h.win)), f((h) => h.pot)];
    console.log(`| ${style} | ${rates(best[i]!).join(' | ')} | ${cols.join(' | ')} |`);
  });

  console.log(`\n装備ごと（${BEST}。1コースで作った数。合成でできた物を含む）\n`);
  console.log(`| 装備 | ${STYLE_IDS.join(' | ')} |`);
  console.log(`|---|${STYLE_IDS.map(() => '---').join('|')}|`);
  const made = new Set<GearId>(['spike', 'flame', 'tonic', ...Object.values(REFORGE).flatMap((to) => Object.values(to))]);
  for (const k of GEAR_IDS.filter((x) => made.has(x))) {
    const cols = best.map((courses) => avg(courses, (c) => c.reduce((s, h) => s + h.made.filter((m) => m === k).length, 0)).toFixed(2));
    console.log(`| ${k} | ${cols.join(' | ')} |`);
  }
}
