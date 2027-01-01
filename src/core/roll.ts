/** 無限煮会の行き先を決める */
import { isExtra } from './data/extra.ts';
import { EVENT_IDS, GROUPS, MID_FOES, WEAK_FOES, type Foe, type Road } from './data/road.ts';
import { pick, rnd } from './rng.ts';
import type { Run } from './types.ts';

function group(run: Run, fight: number): Foe[] {
  // 最後はボスなので、その手前までを段に分ける
  const i = Math.min(GROUPS.length - 1, Math.floor(((fight - 1) * GROUPS.length) / (run.path.length - 1)));
  return [...pick(run, GROUPS[i]!)].map((c): Foe =>
    c === 's' ? { k: pick(run, MID_FOES), strong: true } : { k: pick(run, c === 'w' ? WEAK_FOES : MID_FOES) },
  );
}

/** 次の戦の行き先を2つ。ボス戦の前と、基本の3つの煮会では空 */
export function rollRoads(run: Run): void {
  const fight = run.fight + 1;
  if (!isExtra(run.stew) || fight >= run.path.length) {
    run.road = [];
    return;
  }
  const first: Road = { foes: group(run, fight) };
  let second: Road;
  if (rnd(run) * 100 < run.tune.extra.eventChance) second = { event: pick(run, EVENT_IDS) };
  else {
    second = { foes: group(run, fight) };
    // 同じ組が2つ並んだら、選ぶ意味がないので引き直す
    for (let i = 0; i < 8 && JSON.stringify(second) === JSON.stringify(first); i++) second = { foes: group(run, fight) };
  }
  run.road = rnd(run) < 0.5 ? [first, second] : [second, first];
}
