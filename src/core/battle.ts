import { ENEMIES, type EnemyId } from './data/enemies.ts';
import type { GearId } from './data/gear.ts';
import { pick, rnd } from './rng.ts';
import { MAT_IDS, type Battle, type Enemy, type GameEvent, type Run } from './types.ts';

export type Intent = { t: 'attack'; v: number } | { t: 'guard'; v: number } | { t: 'charge' };

export const alive = (b: Battle): Enemy[] => b.enemies.filter((e) => e.hp > 0);

/** 今の周の、敵の強さの倍率 */
const scaleOf = (run: Run) => run.tune.stews[Math.min(run.stew, run.tune.stews.length) - 1]!;

export function startBattle(run: Run, group: readonly EnemyId[]): GameEvent[] {
  run.battle = {
    enemies: group.map((k, id) => {
      const def = ENEMIES[k];
      const step = def.boss ? 0 : Math.floor(rnd(run) * def.moves.length);
      const hp = Math.max(1, Math.round(def.hp * scaleOf(run).hp));
      return { id, k, hp, max: hp, step, guard: 0, weak: 0 };
    }),
    turn: 1,
    fresh: true,
  };
  run.phase = 'battle';
  run.fight++;
  for (const h of run.heroes) h.block = 0;
  return [{ type: 'battleStart', fight: run.fight }];
}

/** 敵の次の行動。画面の予告と実際の攻撃は、必ずこの値を使う */
export function intent(run: Run, e: Enemy): Intent {
  const moves = ENEMIES[e.k].moves;
  const m = moves[e.step % moves.length]!;
  if (m.t !== 'attack') return m;
  const rage = run.battle ? Math.max(0, run.battle.turn - run.tune.rageAfter) : 0;
  const armor = run.relics.includes('hide3') ? 1 : 0;
  return { t: 'attack', v: Math.max(0, Math.max(1, Math.round(m.v * scaleOf(run).atk) + rage - armor) - e.weak) };
}

function hit(run: Run, e: Enemy, base: number, double: boolean, out: GameEvent[]): void {
  let dmg = base + (run.relics.includes('fang1') ? 1 : 0);
  if (double) dmg *= 2;
  const guarded = Math.min(e.guard, dmg);
  e.guard -= guarded;
  const dealt = dmg - guarded;
  e.hp = Math.max(0, e.hp - dealt);
  out.push({ type: 'hit', enemyId: e.id, dmg: dealt, guarded, hp: e.hp, guard: e.guard });
  if (!e.hp && run.relics.includes('fang2')) heal(run, 3, out);
}

function heal(run: Run, amount: number, out: GameEvent[]): void {
  const h = run.heroes[0]!;
  const v = Math.min(amount, h.max - h.hp);
  h.hp += v;
  out.push({ type: 'heal', amount: v, hp: h.hp });
}

/** 装備を1つ使い、続けて敵が行動する。使えないなら null */
export function useGear(run: Run, gearId: number, targetId: number): GameEvent[] | null {
  const b = run.battle;
  if (run.phase !== 'battle' || !b) return null;
  const gear = gearId ? run.gear.find((g) => g.id === gearId) : null;
  if (gearId && (!gear || gear.d <= 0)) return null;

  const k: GearId = gear ? gear.k : 'fist';
  const def = run.tune.gear[k];
  const hero = run.heroes[0]!;
  const out: GameEvent[] = [];
  if (gear) gear.d--;
  out.push({ type: 'useGear', gearId, k, d: gear ? gear.d : 0 });

  const attacks = !!(def.atk || def.all);
  const double = attacks && b.fresh && run.relics.includes('fang3');
  if (attacks) b.fresh = false;
  if (def.atk) {
    const target = alive(b).find((e) => e.id === targetId) ?? alive(b)[0]!;
    hit(run, target, def.atk, double, out);
  }
  if (def.all) for (const e of alive(b)) hit(run, e, def.all, double, out);
  if (def.block) {
    hero.block += def.block;
    out.push({ type: 'block', amount: def.block, block: hero.block });
  }
  if (def.heal) heal(run, def.heal, out);

  run.stats.uses++;
  if (gear && gear.d === 0) {
    run.stats.broke++;
    out.push({ type: 'gearBroke', gearId: gear.id });
  }

  run.stats.turns++;
  if (alive(b).length) enemyPhase(run, b, out);
  else win(run, b, out);
  return out;
}

function enemyPhase(run: Run, b: Battle, out: GameEvent[]): void {
  const hero = run.heroes[0]!;
  for (const e of alive(b)) {
    const a = intent(run, e);
    e.guard = 0;
    e.weak = 0;
    if (a.t === 'attack') {
      const blocked = Math.min(hero.block, a.v);
      hero.block -= blocked;
      const dmg = a.v - blocked;
      hero.hp = Math.max(0, hero.hp - dmg);
      out.push({ type: 'enemyAttack', enemyId: e.id, dmg, blocked, hp: hero.hp, block: hero.block });
      if (blocked) {
        e.weak = blocked;
        out.push({ type: 'weaken', enemyId: e.id, amount: blocked });
      }
      if (!hero.hp && !run.revived && run.relics.includes('mix3')) {
        run.revived = true;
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
    } else {
      out.push({ type: 'enemyCharge', enemyId: e.id });
    }
    e.step++;
  }
  hero.block = 0;
  b.turn++;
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

function win(run: Run, b: Battle, out: GameEvent[]): void {
  const hero = run.heroes[0]!;
  // 最後の戦いに勝ったら、小釜を挟まずに大釜へ
  const boss = run.fight >= run.path.length;
  run.loot = b.enemies.flatMap((e) => ENEMIES[e.k].drops);
  if (run.relics.includes('mix2')) run.loot.push(pick(run, MAT_IDS));
  for (const k of run.loot) run.mats[k]++;
  hero.block = 0;
  hero.hp = Math.min(hero.max, hero.hp + run.tune.winHeal);
  run.phase = boss ? 'pot' : 'camp';
  run.win = boss;
  out.push({ type: 'win', loot: [...run.loot], hp: hero.hp, boss });
}
