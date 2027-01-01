import { describe, expect, test } from 'vitest';
import { STEWS } from '../src/core/data/extra.ts';
import { isJar } from '../src/core/data/gear.ts';
import { PRESET_IDS, PRESETS } from '../src/core/data/presets.ts';
import { relicSlots } from '../src/core/data/relics.ts';
import { DEFAULT_TUNE } from '../src/core/data/tune.ts';
import { emptyProgress, relicsFor, settle, startOf, startRecord, usedSlots } from '../src/core/progress.ts';
import { newRun } from '../src/core/run.ts';
import { maxDurability, slotsOf } from '../src/core/style.ts';
import { readProgress, readRun, RUN_VERSION } from '../src/platform/save.ts';

const NEXT = STEWS + 1;

const start = (id: (typeof PRESET_IDS)[number]) => {
  const p = emptyProgress();
  startRecord(p, PRESETS[id]);
  const run = newRun(1, relicsFor(p.course, NEXT), DEFAULT_TUNE, NEXT, startOf(p.course, DEFAULT_TUNE));
  return { p, run };
};

describe('デフォルト記録', () => {
  test.each(PRESET_IDS)('%s：枠、耐久の上限、壺の決まりを守る', (id) => {
    const { p, run } = start(id);
    const { course } = p;
    expect(course.stews).toHaveLength(STEWS);
    expect(usedSlots(course)).toBeLessThanOrEqual(relicSlots(NEXT));
    // 並べた煮物は、減らされずに全部付く
    expect(course.equipped).toEqual(PRESETS[id].equipped);
    expect(course.chest.length).toBeLessThanOrEqual(slotsOf(DEFAULT_TUNE, course.style));
    const all = course.chest.flatMap((g) => [g, ...(g.inside ?? [])]);
    expect(new Set(all.map((g) => g.id)).size).toBe(all.length);
    for (const g of all) {
      expect(g.d).toBeLessThanOrEqual(g.max);
      expect(g.max).toBeLessThanOrEqual(maxDurability(DEFAULT_TUNE, course.style));
      expect((g.inside?.length ?? 0) <= DEFAULT_TUNE.extra.jarSize && !g.inside?.some((x) => isJar(x.k))).toBe(true);
    }
    expect(course.chest.filter((g) => g.k === 'keepJar').length).toBeLessThanOrEqual(1);
    // 始まった時の装備は、記録の装備がそのまま
    expect(run.gear.map((g) => g.k)).toEqual(course.chest.map((g) => g.k));
    expect(run.phase).toBe('road');
  });

  test.each(PRESET_IDS)('%s：保存して読み直しても同じ。元の記録は変わらない', (id) => {
    const before = JSON.stringify(PRESETS[id]);
    const { p, run } = start(id);
    expect(readProgress(JSON.stringify(p))).toEqual(p);
    expect(readRun(JSON.stringify({ version: RUN_VERSION, run }))).toEqual(run);
    p.course.chest[0]!.d = 0;
    p.course.equipped.pop();
    expect(JSON.stringify(PRESETS[id])).toBe(before);
  });

  test('遊んだ結果は、図鑑、回数、最高記録に残る。自分の記録は増えない', () => {
    const { p, run } = start('attack');
    expect(p.codex).toEqual(PRESETS.attack.owned);
    Object.assign(run, { phase: 'pot', win: true, mats: { fang: 0, hide: 0, core: 0 } });
    settle(p, run);
    expect([p.plays, p.wins, p.best, p.records]).toEqual([1, 1, NEXT, []]);
  });
});

test('遊んでいない煮会のターン数は、持たせない', () => {
  for (const id of PRESET_IDS) expect(PRESETS[id].stews.map((s) => s.turns)).toEqual([0, 0, 0]);
});
