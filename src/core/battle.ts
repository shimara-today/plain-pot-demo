import type { GearId } from './data/gear.ts';
import { ENEMIES, type EnemyId, type EnemyMove } from './data/enemies.ts';
import { isExtra, STEWS } from './data/extra.ts';
import { gainFine, gainJar } from './camp.ts';
import { isJar } from './data/gear.ts';
import { countOf, DROP_RANKS, relicValue, SERIES, type RelicId } from './data/relics.ts';
import type { Foe } from './data/road.ts';
import type { Tune } from './data/tune.ts';
import { pick, rnd } from './rng.ts';
import { rollRoads } from './roll.ts';
import { titleBlock } from './titles.ts';
import { startThorns, statsOf } from './style.ts';
import { MAT_IDS, TRAIT_IDS, type Battle, type Enemy, type Gear, type GameEvent, type Run } from './types.ts';

export type Intent = EnemyMove;

export const alive = (b: Battle): Enemy[] => b.enemies.filter((e) => e.hp > 0);

/** その煮会の、敵の強さの倍率。無限煮会は、煮会3の倍率から伸び続ける */
export function scaleOf(tune: Tune, stew: number): { hp: number; atk: number } {
  const base = tune.stews[Math.min(stew, tune.stews.length) - 1]!;
  if (!isExtra(stew)) return base;
  const n = stew - STEWS;
  return { hp: base.hp * (tune.extra.hpGrow / 100) ** n, atk: base.atk * (tune.extra.atkGrow / 100) ** n };
}

export function startBattle(run: Run, group: readonly (EnemyId | Foe)[]): GameEvent[] {
  run.battle = {
    enemies: group.map((x, id) => {
      const { k, strong }: Foe = typeof x === 'string' ? { k: x } : x;
      const def = ENEMIES[k];
      const step = def.boss && !isExtra(run.stew) ? 0 : Math.floor(rnd(run) * def.moves.length);
      const hp = Math.max(1, Math.round(def.hp * scaleOf(run.tune, run.stew).hp * (strong ? run.tune.extra.strongHp / 100 : 1)));
      return { id, k, hp, max: hp, step, guard: 0, weak: 0, half: false, ...(strong ? { strong } : {}) };
    }),
    turn: 1,
    fresh: true,
  };
  run.phase = 'battle';
  run.fight++;
  for (const h of run.heroes) {
    h.block = (run.brew?.block ?? 0) + titleBlock(run.tune, run.title);
    h.weak = 0;
    h.thorns = startThorns(run.tune, run.style) + (run.brew?.thorns ?? 0);
  }
  return [{ type: 'battleStart', fight: run.fight }];
}

/** 敵が今使う行動の一覧。体力が半分を切ると変わる敵がいる */
function movesOf(e: Enemy): readonly EnemyMove[] {
  const def = ENEMIES[e.k];
  return e.half && def.half ? def.half : def.moves;
}

/** 敵の次の行動。画面の予告と実際の攻撃は、必ずこの値を使う */
export function intent(run: Run, e: Enemy): Intent {
  const moves = movesOf(e);
  const m = moves[e.step % moves.length]!;
  if (m.t !== 'attack' && m.t !== 'bite') return m;
  const rage = run.battle ? Math.max(0, run.battle.turn - run.tune.rageAfter) : 0;
  const armor = countOf(run.relics, 'hide3');
  const atk = scaleOf(run.tune, run.stew).atk * (e.strong ? run.tune.extra.strongAtk / 100 : 1);
  return { ...m, v: Math.max(0, Math.max(1, Math.round(m.v * atk) + rage - armor) - e.weak) };
}

/** boost は、竜牙酒で最初の攻撃が何倍か */
function hit(run: Run, e: Enemy, base: number, boost: number, weak: number, out: GameEvent[]): void {
  const dmg = Math.max(0, base + countOf(run.relics, 'fang1') + (run.brew?.atk ?? 0) - weak) * boost;
  const guarded = Math.min(e.guard, dmg);
  e.guard -= guarded;
  const dealt = dmg - guarded;
  e.hp = Math.max(0, e.hp - dealt);
  out.push({ type: 'hit', enemyId: e.id, dmg: dealt, guarded, hp: e.hp, guard: e.guard });
  if (!e.hp) drain(run, out);
}

/** 血の腸詰め：撃破で回復 */
function drain(run: Run, out: GameEvent[]): void {
  const n = countOf(run.relics, 'fang2');
  if (n) heal(run, relicValue('fang2', n), out);
}

function heal(run: Run, amount: number, out: GameEvent[]): void {
  const h = run.heroes[0]!;
  // 力尽きた後に、トゲの撃破で回復して生き残らないようにする
  if (!h.hp) return;
  const v = Math.min(amount, h.max - h.hp);
  h.hp += v;
  out.push({ type: 'heal', amount: v, hp: h.hp });
}

/** 壺から1ターンに使える装備の数。壺の耐久は、中身を1つ使うたびに1減る */
export const jarPicks = (run: Run, jar: Gear): number => Math.min(jar.d, jar.inside?.length ?? 0, jarLimit(run.tune, jar.k));
/** 賢者の丸薬で、あと何回起き上がれるか */
export const revivesLeft = (run: Run): number => Math.max(0, countOf(run.relics, 'mix3') - run.revived);

export const jarLimit = (tune: Tune, k: GearId): number => (k === 'keepJar' ? tune.extra.jarPick : 1);

/** 使って耐久がなくなった装備を数える */
function checkBroke(run: Run, gear: Gear | null, out: GameEvent[]): void {
  if (gear?.d !== 0) return;
  run.stats.broke++;
  out.push({ type: 'gearBroke', gearId: gear.id });
}

/** 装備を1つ（壺なら中の装備を選んだ順に）使い、続けて敵が行動する。使えないなら null */
export function useGear(run: Run, gearId: number, targetId: number, inside: readonly number[] = []): GameEvent[] | null {
  const out = heroPart(run, gearId, targetId, inside);
  if (!out) return null;
  const b = run.battle!;
  run.stats.turns++;
  if (alive(b).length) enemyPhase(run, b, run.gear.find((g) => g.id === gearId) ?? null, out);
  else win(run, b, out);
  return out;
}

/** 使った時に、自分の番に起きること。元の run は変えない。画面の見込みに使う */
export function planOf(run: Run, gearId: number, targetId: number, inside: readonly number[] = []): { run: Run; events: GameEvent[] } | null {
  const copy = structuredClone(run);
  const events = heroPart(copy, gearId, targetId, inside);
  return events && { run: copy, events };
}

/** 敵が予告どおりに動いた時に、受けるダメージの合計。守り、軽減、トゲで倒れる敵も数に入れる。run は変えない */
export function incoming(run: Run): number {
  const copy = structuredClone(run);
  const b = copy.battle;
  if (!b || !alive(b).length) return 0;
  const out: GameEvent[] = [];
  enemyPhase(copy, b, null, out);
  return out.reduce((sum, e) => sum + (e.type === 'enemyAttack' ? e.dmg : 0), 0);
}

/** 体力の帯の赤い所。after は、選んだ装備を使った後の状態。left まで減り、回復で埋まれば loss は0 */
export function redPart(run: Run, after: Run = run): { left: number; loss: number } {
  const left = Math.max(0, after.heroes[0]!.hp - incoming(after));
  return { left, loss: Math.max(0, run.heroes[0]!.hp - left) };
}

/** その装備が、使うと壊れるか。after は使った後の状態 */
export const willBreak = (after: Run, g: Gear): boolean => g.d > 0 && after.gear.find((x) => x.id === g.id)?.d === 0;

/** 自分の番。敵が動くところまでは進めない */
function heroPart(run: Run, gearId: number, targetId: number, inside: readonly number[]): GameEvent[] | null {
  const b = run.battle;
  if (run.phase !== 'battle' || !b) return null;
  const gear = gearId ? (run.gear.find((g) => g.id === gearId) ?? null) : null;
  if (gearId && (!gear || gear.d <= 0)) return null;
  const out: GameEvent[] = [];
  if (!gear || !isJar(gear.k)) {
    swing(run, b, gear, gearId, targetId, out);
    checkBroke(run, gear, out);
    return out;
  }
  const items = inside.map((id) => gear.inside?.find((g) => g.id === id));
  if (!items.length || items.length > jarPicks(run, gear) || new Set(items).size < items.length || items.includes(undefined)) return null;
  for (const item of items as Gear[]) {
    // 1つ目で全員倒したら、2つ目は使わずに残る
    if (!alive(b).length) break;
    gear.d--;
    swing(run, b, item, gearId, targetId, out);
    if (item.d > 0) continue;
    gear.inside = gear.inside!.filter((g) => g !== item);
    out.push({ type: 'usedUp', jarId: gearId, k: item.k });
  }
  checkBroke(run, gear, out);
  return out;
}

/** 装備か素手の一振り。cardId は、画面で動かす札（壺の中の装備なら壺） */
function swing(run: Run, b: Battle, gear: Gear | null, cardId: number, targetId: number, out: GameEvent[]): void {
  const def = statsOf(run.tune, run.style, run.stew, gear);
  const hero = run.heroes[0]!;
  if (gear) gear.d--;
  const { weak } = hero;
  hero.weak = 0;
  out.push({ type: 'useGear', gearId: cardId, k: gear ? gear.k : 'fist', d: gear ? gear.d : 0, ...(weak ? { weak } : {}) });

  // 散り際の初期煮物：壊れる一振りは、効果がすべて大きくなる
  const mult = gear && gear.d === 0 && run.style === 'last' ? run.tune.style.lastMult : 1;
  const attacks = !!(def.atk || def.all);
  const boost = attacks && b.fresh ? relicValue('fang3', countOf(run.relics, 'fang3')) : 1;
  if (attacks) b.fresh = false;
  if (def.atk) {
    const target = alive(b).find((e) => e.id === targetId) ?? alive(b)[0]!;
    hit(run, target, def.atk * mult, boost, weak, out);
  }
  if (def.all) for (const e of alive(b)) hit(run, e, (def.all + (run.brew?.all ?? 0)) * mult, boost, weak, out);
  if (def.block) {
    hero.block += def.block * mult;
    out.push({ type: 'block', amount: def.block * mult, block: hero.block });
  }
  if (def.heal) heal(run, def.heal * mult, out);
  if (def.thorns) {
    hero.thorns += def.thorns * mult;
    out.push({ type: 'thornsUp', amount: def.thorns * mult, thorns: hero.thorns });
  }
  if (gear && attacks && run.style === 'blood') heal(run, run.tune.style.bloodHeal, out);
  run.stats.uses++;
}

/** used は、このターンに使った装備。素手なら null */
function enemyPhase(run: Run, b: Battle, used: Gear | null, out: GameEvent[]): void {
  const hero = run.heroes[0]!;
  for (const e of alive(b)) {
    const a = intent(run, e);
    e.guard = 0;
    e.weak = 0;
    if (a.t === 'attack' || a.t === 'bite') {
      let total = 0;
      for (let i = 0; i < ((a.t === 'attack' && a.times) || 1) && e.hp && hero.hp; i++) {
        const blocked = Math.min(hero.block, a.v);
        hero.block -= blocked;
        total += blocked;
        const dmg = a.v - blocked;
        hero.hp = Math.max(0, hero.hp - dmg);
        if (dmg) b.hurt = true;
        out.push({ type: 'enemyAttack', enemyId: e.id, dmg, blocked, hp: hero.hp, block: hero.block });
        if (hero.thorns) thorns(run, e, out);
      }
      if (total && e.hp) {
        e.weak = total;
        out.push({ type: 'weaken', enemyId: e.id, amount: total });
      }
      if (a.t === 'bite' && used && used.d > 0) bite(run, used, out);
      if (!hero.hp && revivesLeft(run)) {
        run.revived++;
        hero.hp = Math.ceil(hero.max / 2);
        out.push({ type: 'revive', hp: hero.hp });
      }
      if (!hero.hp) {
        lose(run, out);
        return;
      }
    } else if (a.t === 'guard') {
      e.guard = a.v;
      out.push({ type: 'enemyGuard', enemyId: e.id, amount: a.v });
    } else if (a.t === 'threaten') {
      hero.weak += a.v;
      out.push({ type: 'threaten', enemyId: e.id, amount: a.v, weak: hero.weak });
    } else {
      out.push({ type: 'enemyCharge', enemyId: e.id });
    }
    const extra = isExtra(run.stew);
    // 無限煮会の敵は、次の行動を乱数で選ぶ。ためた後だけは、続きの大技になる
    const charged = a.t === 'charge';
    e.step = extra && !charged ? nextStep(run, e) : e.step + 1;
    // 予告した行動を終えてから、後半の動きに切り替える
    if (ENEMIES[e.k].half && !e.half && e.hp && e.hp * 2 <= e.max && !(extra && charged)) {
      e.half = true;
      e.step = extra ? nextStep(run, e) : 0;
      out.push({ type: 'enrage', enemyId: e.id });
    }
  }
  // トゲで全滅することがある
  if (!alive(b).length) return win(run, b, out);
  // 煮汁は、次のターンの始めにも働く
  hero.block = run.brew?.block ?? 0;
  if (run.brew?.heal) heal(run, run.brew.heal, out);
  b.turn++;
}

function nextStep(run: Run, e: Enemy): number {
  return Math.floor(rnd(run) * movesOf(e).length);
}

/** トゲは守りを通らない */
function thorns(run: Run, e: Enemy, out: GameEvent[]): void {
  const dmg = run.heroes[0]!.thorns;
  e.hp = Math.max(0, e.hp - dmg);
  out.push({ type: 'thorns', enemyId: e.id, dmg, hp: e.hp });
  if (!e.hp) drain(run, out);
}

function bite(run: Run, gear: Gear, out: GameEvent[]): void {
  gear.d--;
  out.push({ type: 'bite', gearId: gear.id, d: gear.d });
  if (gear.d === 0) {
    run.stats.broke++;
    out.push({ type: 'gearBroke', gearId: gear.id });
  }
}

function lose(run: Run, out: GameEvent[]): void {
  run.phase = 'pot';
  run.win = false;
  out.push({ type: 'lose' });
}

/** デバッグ用：今の戦闘をすぐに終わらせる */
export function endBattle(run: Run, won: boolean): void {
  if (run.phase !== 'battle' || !run.battle) return;
  if (won) win(run, run.battle, []);
  else lose(run, []);
}

/** 煮会の最後の戦か */
export const lastFight = (run: Run): boolean => run.fight >= run.path.length;

function win(run: Run, b: Battle, out: GameEvent[]): void {
  const hero = run.heroes[0]!;
  // 最後の戦いに勝ったら、小釜を挟まずに大釜へ
  const boss = lastFight(run);
  run.loot = b.enemies.flatMap((e) => ENEMIES[e.k].drops);
  for (let i = countOf(run.relics, 'mix2'); i > 0; i--) run.loot.push(pick(run, MAT_IDS));
  for (const k of run.loot) run.mats[k]++;
  // 無限煮会では、強敵が必ず、ほかの敵もまれに変わり種を落とす。性質は敵で決まる
  const { fineDrop, relicDrop, jarDrop } = run.tune.extra;
  const chance = (percent: number): boolean => rnd(run) * 100 < percent;
  run.lootFine = isExtra(run.stew)
    ? b.enemies.filter((e) => e.strong || chance(fineDrop)).map(({ k }) => ({ mat: pick(run, ENEMIES[k].drops), trait: ENEMIES[k].trait ?? pick(run, TRAIT_IDS) }))
    : [];
  for (const { mat, trait } of run.lootFine) gainFine(run, mat, trait);
  const strong = b.enemies.filter((e) => e.strong);
  run.foundRelics = strong.filter(() => chance(relicDrop)).map(() => dropRelic(run));
  for (const _ of strong) if (chance(jarDrop)) gainJar(run);
  run.brew = null;
  hero.block = 0;
  hero.hp = Math.min(hero.max, hero.hp + run.tune.winHeal);
  run.phase = boss ? 'pot' : 'camp';
  run.win = boss;
  if (!boss) rollRoads(run);
  out.push({ type: 'win', loot: [...run.loot], hp: hero.hp, boss, ...(run.lootFine.length ? { fine: [...run.lootFine] } : {}), ...(run.foundRelics.length ? { relics: [...run.foundRelics] } : {}) });
}

/** 強敵が落とす煮物 */
function dropRelic(run: Run): RelicId {
  let left = rnd(run) * 100;
  const rank = DROP_RANKS.find(([, p]) => (left -= p) < 0)?.[0] ?? 1;
  return `${pick(run, SERIES)}${rank}`;
}
