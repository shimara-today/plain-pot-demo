/** 煮物、初期煮物、状況の組み合わせを、シードで決まるでたらめな行動で流し、毎回、破れてはいけない決まりを確かめる */
import { afterAll, expect, test } from 'vitest';
import { incoming, planOf } from '../src/core/battle.ts';
import { gainJar, haveMat, makeGear } from '../src/core/camp.ts';
import { EVENTS } from '../src/core/data/road.ts';
import { countOf, RELIC_IDS, relicSlots, type RelicId } from '../src/core/data/relics.ts';
import { STYLE_IDS } from '../src/core/data/styles.ts';
import { TITLE_IDS } from '../src/core/data/titles.ts';
import { DEFAULT_TUNE, type Tune } from '../src/core/data/tune.ts';
import { choicesOf, canAdd, leftOf, type Picked } from '../src/core/pick.ts';
import { isLogEntry, logOf, type LogEntry } from '../src/core/log.ts';
import { logBlocks } from '../src/game/ui/logText.ts';
import { emptyProgress, play, relicsFor, stackOf, startOf, syncRelics, toggleRelic, toggleStyle, usedSlots, type Progress } from '../src/core/progress.ts';
import { canGoBack } from '../src/core/road.ts';
import { newRun } from '../src/core/run.ts';
import { maxDurability, maxHp, slotsOf } from '../src/core/style.ts';
import { MAT_IDS, TRAIT_IDS, type Action, type Gear, type Run } from '../src/core/types.ts';

/** 落とし物と出来事を多くして、短い間にいろいろな状況を起こす */
const TUNE: Tune = { ...DEFAULT_TUNE, heroHp: 400, extra: { ...DEFAULT_TUNE.extra, jarDrop: 100, relicDrop: 50, fineDrop: 60, eventChance: 50 } };

const sets: RelicId[][] = [
  ...RELIC_IDS.flatMap((id) => [[id], [id, id]]),
  ...RELIC_IDS.flatMap((a, i) => RELIC_IDS.slice(i + 1).map((b) => [a, b])),
];
const cases = sets.flatMap((relics, i) => [1, 4, 5].map((stew, n) => ({ relics, stew, style: STYLE_IDS[(i + n) % STYLE_IDS.length]!, seed: i * 10 + stew })));
/** 起きた行動の数。試したつもりを防ぐ */
const seen: Record<string, number> = {};

/** ゲームの乱数とは別の、行動を選ぶ乱数 */
function dice(seed: number) {
  let r = seed * 7919 + 1;
  const rnd = () => (r = (r * 48271) % 2147483647) / 2147483647;
  return { rnd, pick: <T>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)]! };
}
type Dice = ReturnType<typeof dice>;

/** 画面と同じく、押せる札をたどって入れる */
function fill(run: Run, { pick, rnd }: Dice): Picked[] {
  const picked: Picked[] = [];
  const n = rnd() < 0.3 ? 1 : 2;
  while (picked.length < n) {
    const mats = MAT_IDS.filter((m) => canAdd(run, picked, m));
    if (!mats.length) break;
    const mat = pick(mats);
    const trait = pick([undefined, ...TRAIT_IDS].filter((x) => leftOf(run, picked, mat, x) > 0));
    picked.push(trait ? { mat, trait } : { mat });
  }
  return picked;
}

function nextAction(run: Run, d: Dice): Action {
  const { pick, rnd } = d;
  const any = (): number => pick(run.gear)?.id ?? 0;
  if (run.phase === 'battle') {
    const g = pick<Gear | null>([...run.gear, null]);
    const start = Math.floor(rnd() * 3);
    return { type: 'useGear', gearId: g?.id ?? 0, targetId: pick(run.battle!.enemies).id, inside: g?.inside?.slice(start, start + 1 + Math.floor(rnd() * 2)).map((x) => x.id) };
  }
  if (run.phase === 'road' && canGoBack(run) && rnd() < 0.3) return { type: 'backToCamp' };
  if (run.phase === 'road') return { type: 'chooseRoad', i: Math.floor(rnd() * 2) };
  if (run.phase === 'event') return { type: 'chooseEvent', option: pick(EVENTS[run.event!]), gearId: any() };
  const jar = run.gear.find((g) => g.inside);
  const roll = rnd();
  if (run.found && roll < 0.8) return { type: 'takeJar', replaceId: pick([undefined, any()]) };
  if (jar && roll < 0.2) return { type: 'stuff', jarId: jar.id, gearId: any() };
  if (roll < 0.7) {
    const choice = pick(choicesOf(run, fill(run, d), pick([undefined, ...run.gear])));
    if (choice) return choice.action;
  }
  if (roll < 0.78) return { type: 'moveGear', gearId: any(), by: pick([-1, 1]) };
  if (roll < 0.82 && run.gear.length > 2) return { type: 'discard', gearId: any() };
  // できないはずの行動も混ぜる
  if (roll < 0.88) return { type: 'repair', mat: pick(MAT_IDS), gearId: any(), traits: [pick(TRAIT_IDS), pick(TRAIT_IDS), pick(TRAIT_IDS)].slice(0, 1 + Math.floor(rnd() * 3)) };
  return { type: 'leaveCamp' };
}

const json = JSON.stringify;
const count = (n: number) => Number.isInteger(n) && n >= 0;

/** 破れた決まり。なければ空 */
function broken(run: Run): string[] {
  const out: string[] = [];
  const no = (bad: boolean, what: string) => void (bad && out.push(what));
  const h = run.heroes[0]!;
  const gear = run.gear.flatMap((g) => [g, ...(g.inside ?? [])]);
  no(!count(h.hp) || h.hp > h.max, `体力 ${h.hp}/${h.max}`);
  no(h.max !== maxHp(run.tune, run.style, run.relics, run.bonusHp), '最大体力');
  no(!h.hp && run.phase !== 'pot', '体力0で続いている');
  no(MAT_IDS.some((k) => !count(run.mats[k]) || Object.values(run.fine[k]).some((n) => !count(n) || !n)), '素材の数');
  no(run.gear.length > slotsOf(run.tune, run.style), '装備の枠');
  no(gear.some((g) => !count(g.d) || g.d > g.max), '耐久');
  no(run.gear.some((g) => (g.inside?.length ?? 0) > run.tune.extra.jarSize || g.inside?.some((x) => !x.d || x.inside)), '壺の中身');
  no(run.gear.filter((g) => g.k === 'keepJar').length > 1, '保存の壺は1つ');
  no(new Set(gear.map((g) => g.id)).size !== gear.length, '番号の重なり');
  no(run.phase === 'battle' && run.battle!.enemies.every((e) => !e.hp), '敵のいない戦い');
  no(run.phase === 'road' && run.road.length !== 2, '行き先の数');
  no(json(JSON.parse(json(run))) !== json(run), '保存すると変わる');
  return out;
}

/** ログに残した種類の数 */
const logged: Record<string, number> = {};
/** 行動のログが、文章にでき、増減と合っているか */
function badLog(before: string, a: Action, events: NonNullable<ReturnType<typeof play>>, run: Run): string[] {
  const was = JSON.parse(before) as Run;
  const log = logOf(was, a, events, run);
  for (const e of log) logged[e.t] = (logged[e.t] ?? 0) + 1;
  const out: string[] = [];
  if (!log.length && !['moveGear', 'leaveCamp', 'backToCamp'].includes(a.type)) out.push('ログがない');
  if (!log.every(isLogEntry) || json(JSON.parse(json(log))) !== json(log)) out.push('ログを保存すると変わる');
  const text = logBlocks(log).flatMap((b) => b.rows.map((r) => r.text));
  if (text.some((s) => !s || /undefined|NaN|[{}]/.test(s))) out.push(`ログの文章 ${text.join('／')}`);
  // ログの増減を足すと、体力の変化になる
  const hp = log.reduce((n: number, e: LogEntry) => (e.t === 'turn' ? e.hp : 'heal' in e ? n + e.heal : e.t === 'choice' ? n + e.hp : n), was.heroes[0]!.hp);
  if (hp !== run.heroes[0]!.hp) out.push(`ログの体力 ${hp}/${run.heroes[0]!.hp}`);
  return out;
}

/** 1回行動し、破れた決まりを返す */
function step(p: Progress, run: Run, a: Action): string[] {
  const before = json(run);
  const mats = MAT_IDS.reduce((n, k) => n + haveMat(run, k), 0);
  const maxOf = new Map(run.gear.map((g) => [g.id, g.max]));
  const plan = a.type === 'useGear' ? planOf(run, a.gearId, a.targetId, a.inside) : null;
  const hurt = plan && incoming(plan.run);
  const out = json(run) === before ? [] : ['見込みが元の戦いを変えた'];
  const events = play(p, run, a);
  if (!events) return json(run) === before && !plan ? out : [...out, 'できない行動で変わった'];
  seen[a.type] = (seen[a.type] ?? 0) + 1;
  out.push(...badLog(before, a, events, run));
  if (plan) {
    if (json(events.slice(0, plan.events.length)) !== json(plan.events)) out.push('見込みと結果が違う');
    if (events.reduce((n, e) => n + (e.type === 'enemyAttack' ? e.dmg : 0), 0) !== hurt) out.push('受ける合計が違う');
  }
  const used = mats - MAT_IDS.reduce((n, k) => n + haveMat(run, k), 0);
  if (['craft', 'mix', 'drink'].includes(a.type) ? used !== 2 : ['stuff', 'takeJar', 'discard', 'moveGear', 'leaveCamp'].includes(a.type) && used) out.push(`素材が${used}減った`);
  // 上限を超えた装備は、初期煮物を外した後だけ。その時も、増えはしない
  const top = maxDurability(run.tune, run.style);
  for (const g of run.gear) if (g.max > Math.max(top, maxOf.get(g.id) ?? 0)) out.push(`耐久の上限 ${g.k} ${g.max}/${top}`);
  if (a.type === 'backToCamp' && json({ ...run, phase: '', road: [] }) !== json({ ...JSON.parse(before), phase: '', road: [] })) out.push('小釜へ戻ると変わる');
  if (usedSlots(p.course) > relicSlots(run.stew)) out.push('煮物の枠');
  if (p.course.equipped.some((id) => countOf(p.course.equipped, id) > stackOf(p.course, id, run.stew))) out.push('持っている数より多く付けた');
  if (json(relicsFor(p.course, run.stew)) !== json(run.relics)) out.push('付けた煮物と、効く煮物が違う');
  return [...out, ...broken(run)];
}

test.each([0, 1, 2, 3, 4, 5])('煮物の1個、2個、2種の組を、でたらめに遊んでも決まりが破れない（%i）', (part) => {
  for (const { relics, stew, style, seed } of cases.filter((_, i) => i % 6 === part)) {
    const d = dice(seed + 1);
    const p = emptyProgress();
    const c = p.course;
    c.style = style;
    c.stews = Array.from({ length: stew - 1 }, () => ({ win: true, fight: 7, turns: 1, relic: null }));
    c.owned = [...new Set(relics)];
    c.equipped = stew > 3 ? [...relics] : [...c.owned];
    for (const id of relics) c.counts[id] = (c.counts[id] ?? 0) + 1;
    c.bonusHp = seed % 3;
    const run = newRun(seed, relicsFor(c, stew), TUNE, stew, startOf(c, TUNE, [], TITLE_IDS[seed % 7] ?? null));
    // 上限の近くで起きることも試す
    if (seed % 2) for (const g of run.gear) g.max += 9;
    if (stew > 3) run.gear.push(makeGear(run, 'oddJar', false));
    // 枠が満杯の時だけ起きることも試す
    while (stew > 4 && run.gear.length < slotsOf(TUNE, style)) run.gear.push(makeGear(run, 'spike', false));
    for (let i = 0; i < 300 && run.phase !== 'pot'; i++) {
      if (run.phase === 'camp') {
        run.mats[d.pick(MAT_IDS)]++;
        // 強敵と行商を待つと少ないので、壺を時々拾わせる
        if (stew > 3 && d.rnd() < 0.05) gainJar(run);
      }
      // 無限煮会の小釜と行き先では、煮物を付け替えられる
      if (stew > 3 && (run.phase === 'camp' || run.phase === 'road') && d.rnd() < 0.1 && toggleRelic(c, d.pick(c.owned), stew)) {
        syncRelics(c, run);
        seen.toggle = (seen.toggle ?? 0) + 1;
      }
      if (stew > 3 && (run.phase === 'camp' || run.phase === 'road') && d.rnd() < 0.05 && toggleStyle(c, TUNE, run.gear.length, stew)) {
        syncRelics(c, run);
        seen.style = (seen.style ?? 0) + 1;
      }
      const a = nextAction(run, d);
      const bad = step(p, run, a);
      if (bad.length) expect.fail(`${bad.join('、')}：シード${seed} 煮会${stew} ${style} 煮物 ${run.relics.join('+')} 行動${i} ${json(a)}`);
    }
  }
});

afterAll(() => process.env.SEEN && console.log(seen));
test('どの行動も、十分な回数を試している', () => {
  for (const type of ['useGear', 'repair', 'reforge', 'craft', 'mix', 'drink', 'stuff', 'takeJar', 'discard', 'moveGear', 'chooseRoad', 'chooseEvent', 'leaveCamp', 'backToCamp', 'toggle', 'style']) expect(seen[type] ?? 0, type).toBeGreaterThan(30);
  for (const type of ['fight', 'event', 'turn', 'win', 'repair', 'mix', 'reforge', 'craft', 'drink', 'stuff', 'jar', 'discard', 'choice']) expect(logged[type] ?? 0, `ログの ${type}`).toBeGreaterThan(30);
});
