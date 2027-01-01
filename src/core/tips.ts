/** 初めて遊ぶ人に出す、1行の説明。1つにつき1回だけ */
import type { Run } from './types.ts';

export const TIP_IDS = ['choose', 'red', 'wear', 'camp', 'pot'] as const;
export type TipId = (typeof TIP_IDS)[number];

/**
 * 今の場面で出す説明。なければ null。一度でも煮会を終えた人には出さない。
 * loss は、選んだ装備を使った後に受けるダメージ。まだ選んでいなければ null
 */
export function tipFor(p: { plays: number; tips: readonly TipId[] }, run: Run, loss: number | null = null): TipId | null {
  if (p.plays) return null;
  const now = (): TipId | null => {
    if (run.phase === 'camp' || run.phase === 'pot') return run.phase;
    if (run.phase !== 'battle') return null;
    if (loss !== null) return loss > 0 ? 'red' : null;
    if (!run.stats.uses) return 'choose';
    return run.gear.some((g) => g.d < g.max) ? 'wear' : null;
  };
  const id = now();
  return id && !p.tips.includes(id) ? id : null;
}
