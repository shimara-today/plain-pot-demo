/**
 * 自動プレイで勝率などを測る。コース（3つの煮会）を通しで遊ぶ。
 * 使い方：npm run simulate -- [回数] [変える数値のJSON] [quick|extra]
 * 例：npm run simulate -- 300 '{"fights":5,"gear":{"flame":{"atk":9}}}'
 * 回数は、初期煮物1つあたりのコース数。JSON はデバッグ画面の「値をコピー」と同じ形。書かなかった項目は初期値になる。
 * quick を付けると、上手い打ち方の初期煮物ごとの勝率だけを出す（数値の当たりを探す時に使う）。
 * extra を付けると、煮会3に勝ったコースを無限煮会へ進めて、何つ目の煮会まで行けるかを出す。
 * presets を付けると、デフォルト記録（src/core/data/presets.ts）ごとに、何つ目の煮会まで行けるかを出す。
 */
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { alive, jarPicks } from '../src/core/battle.ts';
import { afterMix, afterRepair, afterReforge, brewPlus, canDrink, canMix, canRepair, canStuff, crafted, gearFull, haveMat, PICK_MAX, reforgeOf, releaseHeal, repairCost } from '../src/core/camp.ts';
import { potMats, relicOf } from '../src/core/cauldron.ts';
import { isExtra, STEWS } from '../src/core/data/extra.ts';
import { GEAR_IDS, isJar, recipeOf, REFORGE, type GearId } from '../src/core/data/gear.ts';
import { type RelicId } from '../src/core/data/relics.ts';
import { PRESET_IDS, PRESETS, type PresetId } from '../src/core/data/presets.ts';
import { STYLE_IDS, type StyleId } from '../src/core/data/styles.ts';
import { readTune } from '../src/core/data/tune.ts';
import { carryCount, play as playAction, emptyProgress, relicsFor, settle, startOf, startRecord, toggleRelic, type Progress } from '../src/core/progress.ts';
import { canChoose } from '../src/core/road.ts';
import { act, newRun, type Start } from '../src/core/run.ts';
import { statsOf } from '../src/core/style.ts';
import { MAT_IDS, TRAIT_IDS, type Action, type Gear, type MatId, type Run, type TraitId } from '../src/core/types.ts';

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

/** 戦いを読む間は装備の段と補正が変わらないので、値打ちを装備の番号ごとに覚える。読む時だけ配列にする */
let known: number[] | null = null;

/** 装備の耐久1あたりの値打ち（自動プレイの目安） */
function value(r: Run, p: Policy, g: Pick<Gear, 'k' | 'lv' | 'plus'> & { id?: number }): number {
  if (!known || g.id === undefined) return rate1(r, p, g);
  return (known[g.id] ??= rate1(r, p, g));
}

function rate1(r: Run, p: Policy, g: Pick<Gear, 'k' | 'lv' | 'plus'>): number {
  const n = statsOf(r.tune, r.style, r.stew, g);
  if (!p.guard && !n.atk && !n.all && !n.heal) return 0;
  const drain = r.style === 'blood' && (n.atk || n.all) ? r.tune.style.bloodHeal : 0;
  return n.atk + n.all * 1.25 + n.block * 0.75 + (n.heal + drain) * 0.85 + n.thorns * 2;
}

/** 残り耐久 d の装備の値打ち。散り際の初期煮物は、最後の一振りが大きい */
const worth = (r: Run, p: Policy, g: Gear, d = g.d): number => g.inside ? 4 * d + g.inside.reduce((s, x) => s + worth(r, p, x), 0) : (d > 0 ? (d + (r.style === 'last' ? r.tune.style.lastMult - 1 : 0)) * value(r, p, g) : 0);

const clone = (r: Run): Run => ({
  ...r,
  mats: { ...r.mats },
  fine: { fang: { ...r.fine.fang }, hide: { ...r.fine.hide }, core: { ...r.fine.core } },
  gear: r.gear.map((g) => ({ ...g, ...(g.inside ? { inside: g.inside.map((x) => ({ ...x })) } : {}) })),
  heroes: r.heroes.map((h) => ({ ...h })),
  battle: r.battle && { ...r.battle, enemies: r.battle.enemies.map((e) => ({ ...e })) },
  stats: { ...r.stats },
});

function battleMoves(r: Run, p: Policy): Action[] {
  const out: Action[] = [];
  const targets = alive(r.battle!);
  const seen = new Set<string>();
  for (const g of [...r.gear, null]) {
    if (g?.inside) {
      // 壺は、中の1つか、値打ちの高い2つを使う
      const items = [...g.inside].sort((a, b) => value(r, p, b) - value(r, p, a));
      const n = jarPicks(r, g);
      const uses = [...(n ? items.map((x) => [x.id]) : []), ...(n > 1 ? [items.slice(0, n).map((x) => x.id)] : [])];
      for (const inside of uses) out.push({ type: 'useGear', gearId: g.id, targetId: targets[0]!.id, inside });
      continue;
    }
    // Lv と補正は無限煮会でだけ効くので、それより前は同じ装備とみなす
    const key = g ? `${g.k}${g.d}${isExtra(r.stew) ? `${g.lv}${JSON.stringify(g.plus)}` : ''}` : 'fist';
    if ((g && (g.d <= 0 || !value(r, p, g))) || seen.has(key)) continue;
    seen.add(key);
    const aimed = statsOf(r.tune, r.style, r.stew, g).atk > 0;
    for (const t of aimed ? targets : targets.slice(0, 1)) out.push({ type: 'useGear', gearId: g?.id ?? 0, targetId: t.id });
  }
  return out;
}

function score(r: Run, p: Policy): number {
  if (r.phase === 'pot' && !r.win) return -1e6;
  const hero = r.heroes[0]!;
  const fighting = r.phase === 'battle';
  const foes = fighting ? alive(r.battle!).reduce((s, e) => s + e.hp + 6, 0) : 0;
  const gear = r.gear.reduce((s, g) => s + worth(r, p, g), 0);
  // トゲは戦の間ずっと効くので、読み切れない先の分を足す
  return hero.hp * 1.5 - foes * 1.5 + gear * 0.6 + (fighting ? hero.thorns * 2 : 0);
}

/** 今の戦いで、次の一手を選ぶ */
function bestUse(r: Run, p: Policy, depth: number): Action {
  known = [];
  const [, a] = search(r, p, depth);
  known = null;
  return a!;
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

/** 変わり種があれば先に使う */
const fineOf = (r: Run, mat: MatId, n: number): TraitId[] => TRAIT_IDS.flatMap((t) => Array<TraitId>(r.fine[mat][t] ?? 0).fill(t)).slice(0, n);

/** 装備の値打ちが一番増える使い方を選ぶ。増えなければ null */
function campMove(r: Run, p: Policy): Action | null {
  let best: Action | null = null;
  // 最後の戦いの前は、取っておく意味がない
  const hold = r.fight >= r.path.length - 1 ? 0 : p.hold;
  let gain = 0;
  const consider = (g: number, a: Action) => {
    if (g > gain) [gain, best] = [g, a];
  };
  // 枠がいっぱいなら、値打ちの低い装備を壺へ移して、作る場所を空ける
  const jar = gearFull(r) && r.gear.find((g) => g.inside && g.inside.length < r.tune.extra.jarSize);
  if (jar) {
    const low = r.gear.filter((g) => canStuff(r, jar, g)).sort((a, b) => worth(r, p, a) - worth(r, p, b))[0];
    if (low) return { type: 'stuff', jarId: jar.id, gearId: low.id };
  }
  if (r.found) return { type: 'takeJar', replaceId: [...r.gear].filter((g) => !isJar(g.k)).sort((a, b) => worth(r, p, a) - worth(r, p, b))[0]?.id };
  for (const a of MAT_IDS)
    for (const b of MAT_IDS) {
      const k = recipeOf(a, b);
      if (!k || a > b || !haveMat(r, a) || !haveMat(r, b)) continue;
      const fine = { traitA: fineOf(r, a, 1)[0], traitB: fineOf(r, b, 1)[0] };
      const add = worth(r, p, crafted(r, k, [fine.traitA, fine.traitB])) - 2 * hold;
      if (!gearFull(r)) consider(add, { type: 'craft', a, b, ...fine });
      // 回復は、体力1が装備の値打ち2くらい
      else for (const g of r.gear) consider(add - worth(r, p, g) + releaseHeal(r, g) * 2, { type: 'craft', a, b, replaceId: g.id, ...fine });
    }
  for (const mat of MAT_IDS)
    for (const g of r.gear) {
      const k = p.reforge && reforgeOf(r, mat, g);
      // 心臓の丸煮があれば1つで済むが、変わり種を2つ使うこともできる
      for (let n = repairCost(r); n <= PICK_MAX; n++) {
        const fine = fineOf(r, mat, n);
        const more = n > repairCost(r);
        if (more && fine.length < n) break;
        const cost = n * hold;
        if (p.repair && canRepair(r, mat, g) && !(more && isJar(g.k))) consider(worth(r, p, afterRepair(r, g, fine)) - worth(r, p, g) - cost, { type: 'repair', mat, gearId: g.id, traits: fine });
        if (k && !(more && isJar(k))) consider(worth(r, p, afterReforge(r, g, k, fine)) - worth(r, p, g) - cost, { type: 'reforge', mat, gearId: g.id, traits: fine });
      }
    }
  if (isExtra(r.stew) && p.repair)
    for (const a of MAT_IDS)
      for (const b of MAT_IDS)
        for (const g of r.gear) {
          if (a >= b || !canMix(r, a, b, g)) continue;
          const fine = { traitA: fineOf(r, a, 1)[0], traitB: fineOf(r, b, 1)[0] };
          consider(worth(r, p, afterMix(r, g, a, b, [fine.traitA, fine.traitB])) - worth(r, p, g) - 2 * hold, { type: 'mix', a, b, gearId: g.id, ...fine });
        }
  // 煮汁の値打ちは、次の戦が4ターンほど続くと見積もる
  if (canDrink(r) && p.repair)
    for (const a of MAT_IDS)
      for (const b of MAT_IDS) {
        if (a > b || haveMat(r, a) < (a === b ? 2 : 1) || !haveMat(r, b)) continue;
        const [traitA, traitB] = a === b ? fineOf(r, a, 2) : [fineOf(r, a, 1)[0], fineOf(r, b, 1)[0]];
        const n = brewPlus(r, a, b, [traitA, traitB]);
        consider(((n.atk ?? 0) + (n.block ?? 0) * 0.75 + (n.heal ?? 0) * 0.85 + (n.all ?? 0) * 0.4 + (n.thorns ?? 0)) * 4 - 2 * hold, { type: 'drink', a, b, traitA, traitB });
      }
  return best;
}

/** 無限煮会の行き先。体力が少なければ出来事へ、多ければ強敵へ行く */
function roadMove(r: Run): Action {
  const h = r.heroes[0]!;
  const rate = h.hp / h.max;
  const score = r.road.map((road) => {
    if ('event' in road) return rate < 0.55 ? 3 : road.event === 'peddler' || (rate > 0.8 && road.event !== 'spring') ? 1.5 : 0.5;
    const strong = road.foes.some((f) => f.strong);
    return strong ? (rate > 0.7 ? 2 : 0) : 1;
  });
  return { type: 'chooseRoad', i: score[1]! > score[0]! ? 1 : 0 };
}

function eventMove(r: Run, p: Policy): Action {
  const h = r.heroes[0]!;
  const rate = h.hp / h.max;
  const trade = [...MAT_IDS].sort((a, b) => r.mats[b] - r.mats[a])[0]!;
  switch (r.event!) {
    case 'peddler':
      if (canChoose(r, 'jar') && !gearFull(r) && !r.gear.some((g) => isJar(g.k))) return { type: 'chooseEvent', option: 'jar' };
      return { type: 'chooseEvent', option: canChoose(r, trade) ? trade : 'pass' };
    case 'spring':
      return { type: 'chooseEvent', option: rate < 0.7 ? 'drink' : 'gather' };
    case 'forge': {
      const gear = r.gear.filter((g) => !isJar(g.k)).sort((a, b) => value(r, p, b) - value(r, p, a))[0];
      return rate > 0.7 && gear && canChoose(r, 'hammer') ? { type: 'chooseEvent', option: 'hammer', gearId: gear.id } : { type: 'chooseEvent', option: 'pass' };
    }
    case 'oddPot':
      return { type: 'chooseEvent', option: rate > 0.8 && canChoose(r, 'taste') ? 'taste' : 'pass' };
  }
}

/** 1煮会の結果 */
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

function play(seed: number, p: Policy, relics: readonly RelicId[], stew: number, start: Start, progress: Progress): [Run, Stew] {
  const r = newRun(seed, relics, tune, stew, start);
  const made: GearId[] = [];
  while (r.phase !== 'pot') {
    // 無限煮会は敵が多く長いので、読みを1手浅くして時間を抑える
    const a: Action =
      r.phase === 'battle'
        ? bestUse(r, p, isExtra(stew) ? 2 : 3)
        : r.phase === 'road'
          ? roadMove(r)
          : r.phase === 'event'
            ? eventMove(r, p)
            : (campMove(r, p) ?? { type: 'leaveCamp' });
    const events = playAction(progress, r, a);
    if (!events) throw new Error(`できない行動：${JSON.stringify(a)}`);
    for (const e of events) if (e.type === 'crafted' || e.type === 'reforged') made.push(e.k);
  }
  const { turns, repair, reforge, craft, broke } = r.stats;
  return [r, { win: r.win, hp: r.heroes[0]!.hp, turns, repair, reforge, craft, broke, pot: relicOf(potMats(r), tune)?.count ?? 0, made }];
}

/** 無限煮会で装備する煮物の、選ぶ順の目安 */
const LIKED: Record<RelicId, number> = {
  mix3: 9, fang3: 8, fang1: 7, hide3: 7, hide1: 5, mix2: 5, fang2: 4, core3: 4, core2: 3, mix1: 3, hide2: 2, core1: 1,
};

/** 無限煮会がいつまでも終わらない組み合わせがないかを見るための、打ち切り */
const CAP = 30;

/**
 * 続けて stews 煮会。煮物は手に入れた順に、枠の数まで使う。引き継ぐ装備は、値打ちの高い順。
 * extra なら、煮会3に勝ったコースを、負けるまで無限煮会へ進める。
 */
function playCourse(seed: number, p: Policy, style: StyleId, stews: number, extra = false, preset?: PresetId): Stew[] {
  const progress: Progress = emptyProgress();
  // デフォルト記録は、煮会4から始める
  if (preset) startRecord(progress, PRESETS[preset]);
  else progress.course.style = style;
  const { course } = progress;
  const first = preset ? STEWS : 0;
  let last: Run | null = null;
  const out: Stew[] = [];
  for (let i = first; i < stews || (extra && i < CAP && (out.at(-1)?.win ?? true)); i++) {
    const prev = last;
    const rank = (g: Gear) => worth(prev!, p, g) * 100 + worth(prev!, p, g, g.max);
    const stew = i + 1;
    // 無限煮会では、強い煮物から選ぶ
    if (isExtra(stew)) {
      course.equipped = [];
      for (const id of [...course.owned].sort((a, b) => LIKED[b] - LIKED[a])) toggleRelic(course, id, stew);
    }
    const ids = prev && !isExtra(stew) ? [...course.chest].sort((a, b) => rank(b) - rank(a)).slice(0, carryCount(course, tune)).map((g) => g.id) : [];
    // 最初の3つの煮会のシードは、前の記録と比べられるように変えない
    const [run, result] = play(i < STEWS ? seed * STEWS + i : seed * CAP + i, p, relicsFor(course, stew), stew, startOf(course, tune, ids), progress);
    settle(progress, run);
    last = run;
    out.push(result);
  }
  return out;
}

interface Job {
  policy: Policy;
  style: StyleId;
  from: number;
  n: number;
  stews: number;
  extra: boolean;
  preset?: PresetId;
}

if (!isMainThread) {
  const { policy, style, from, n, stews, extra, preset } = workerData as Job;
  parentPort!.postMessage(Array.from({ length: n }, (_, i) => playCourse((from + i) * 7919 + 1, policy, style, stews, extra, preset)));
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
  const many = async (policy: Policy, style: StyleId, from: number, n: number, stews: number, extra = false, preset?: PresetId): Promise<Stew[][]> => {
    const size = extra ? 5 : 25;
    const jobs = Array.from({ length: Math.ceil(n / size) }, (_, i) => work({ policy, style, from: from + i * size, n: Math.min(size, n - i * size), stews, extra, preset }));
    return (await Promise.all(jobs)).flat();
  };

  const avg = <T>(list: T[], f: (x: T) => number) => (list.length ? list.reduce((s, x) => s + f(x), 0) / list.length : 0);
  const rate = (list: Stew[]) => avg(list, (h) => Number(h.win));
  const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
  const rates = (courses: Stew[][]) => [
    ...Array.from({ length: STEWS }, (_, i) => pct(rate(courses.map((c) => c[i]!)))),
    pct(avg(courses, (c) => Number(c.every((h) => h.win)))),
  ];

  /** 素材の取っておき方は、本番とは別のシードで、煮会1の成績が一番良いものを選ぶ */
  const run = async (base: Omit<Policy, 'hold'>, style: StyleId, n: number, extra = false, preset?: PresetId) => {
    const tried = await Promise.all(
      [0, 5, 10, 15].map(async (hold) => {
        const stews = (await many({ ...base, hold }, style, 1e6, Math.max(25, Math.ceil(n / 4)), 1)).flat();
        return { hold, s: rate(stews) * 100 + avg(stews, (h) => h.hp) / 10 };
      }),
    );
    const { hold } = tried.sort((a, b) => b.s - a.s)[0]!;
    return many({ ...base, hold }, style, 0, n, STEWS, extra, preset);
  };
  const perStyle = (base: Omit<Policy, 'hold'>, n: number) => Promise.all(STYLE_IDS.map((style) => run(base, style, n)));

  const BEST = '守りも、鍛錬、合成も';
  const others: [string, Omit<Policy, 'hold'>][] = [
    ['火力だけ、作成だけ', { guard: false, repair: false, reforge: false }],
    ['火力だけ、鍛錬、合成も', { guard: false, repair: true, reforge: true }],
    ['守りも、鍛錬も', { guard: true, repair: true, reforge: false }],
  ];
  if (process.argv[4] === 'presets') {
    const all = await Promise.all(PRESET_IDS.map((id) => run({ guard: true, repair: true, reforge: true }, PRESETS[id].style!, N, true, id)));
    console.log(`デフォルト記録（1つあたり${N}コース）。変えた数値：${process.argv[3] ?? 'なし'}\n`);
    console.log('| 記録 | 無限煮会5 | 無限煮会6 | 無限煮会7 | 無限煮会10 | 中央の煮会 | 一番先 |');
    console.log('|---|---|---|---|---|---|---|');
    PRESET_IDS.forEach((id, i) => {
      // 1つ目が煮会4。挑んだ煮会の番号にする
      const last = all[i]!.map((c) => c.length + STEWS).sort((a, b) => a - b);
      const reach = (n: number) => pct(avg(last, (x) => Number(x >= n)));
      console.log(`| ${id} | ${[reach(5), reach(6), reach(7), reach(10), last[Math.floor(last.length / 2)], last.at(-1)].join(' | ')} |`);
    });
    return;
  }
  if (process.argv[4] === 'extra') {
    const all = await Promise.all(STYLE_IDS.map((style) => run({ guard: true, repair: true, reforge: true }, style, N, true)));
    console.log(`無限煮会（初期煮物1つあたり${N}コース）。変えた数値：${process.argv[3] ?? 'なし'}\n`);
    console.log('「何つ目の煮会まで」は、無限煮会へ進んだコースのうち、その煮会に挑めた割合\n');
    console.log('| 初期煮物 | 無限煮会へ | 無限煮会5 | 無限煮会6 | 無限煮会7 | 無限煮会10 | 中央の煮会 | 一番先 |');
    console.log('|---|---|---|---|---|---|---|---|');
    const line = (name: string, courses: Stew[][]) => {
      const entered = courses.filter((c) => c.length > STEWS);
      const reach = (n: number) => pct(avg(entered, (c) => Number(c.length >= n)));
      const sorted = entered.map((c) => c.length).sort((a, b) => a - b);
      const cols = [pct(entered.length / courses.length), reach(5), reach(6), reach(7), reach(10), sorted[Math.floor(sorted.length / 2)] ?? '-', sorted.at(-1) ?? '-'];
      console.log(`| ${name} | ${cols.join(' | ')} |`);
    };
    STYLE_IDS.forEach((style, i) => line(style, all[i]!));
    line('全体', all.flat());
    return;
  }
  const bestRun = perStyle({ guard: true, repair: true, reforge: true }, N);
  if (process.argv[4] === 'quick') {
    const best = await bestRun;
    const line = (courses: Stew[][]) => rates(courses).join(' ');
    console.log(`全体 ${line(best.flat())}｜${STYLE_IDS.map((style, i) => `${style} ${line(best[i]!)}`).join('｜')}`);
    return;
  }
  const [best, rows] = await Promise.all([
    bestRun,
    Promise.all(others.map(async ([name, base]): Promise<[string, Stew[][]]> => [name, (await perStyle(base, Math.ceil(N / 4))).flat()])),
  ]);
  rows.push([BEST, best.flat()]);

  console.log(`初期煮物1つあたり${N}コース（比較の打ち方は${Math.ceil(N / 4)}コース）。変えた数値：${process.argv[3] ?? 'なし'}\n`);
  console.log('打ち方の比較（6つの初期煮物を同じ数ずつ）\n');
  console.log('| 打ち方 | 煮会1 | 煮会2 | 煮会3 | 3連勝 | 平均ターンの合計 |');
  console.log('|---|---|---|---|---|---|');
  for (const [name, courses] of rows) {
    const turns = avg(courses, (c) => c.reduce((s, h) => s + h.turns, 0));
    console.log(`| ${name} | ${rates(courses).join(' | ')} | ${turns.toFixed(0)} |`);
  }

  console.log(`\n初期煮物ごと（${BEST}）\n`);
  console.log('| 初期煮物 | 煮会1 | 煮会2 | 煮会3 | 3連勝 | 1煮会のターン | 鍛錬 | 合成 | 作成 | 壊れた | 勝った時の残り体力 | 大釜の素材 |');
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
