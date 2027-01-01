import type { Rank, RelicId, Series } from './data/relics.ts';
import type { Tune } from './data/tune.ts';
import { MAT_IDS, type FineMats, type MatId, type Mats, type Run } from './types.ts';

export interface RelicResult {
  id: RelicId;
  series: Series;
  rank: Rank;
  count: number;
}

/** 素材から決まる煮物。素材がなければ null */
export function relicOf(m: Mats, tune: Pick<Tune, 'rank2' | 'rank3'>): RelicResult | null {
  const count = m.fang + m.hide + m.core;
  if (!count) return null;
  const most = Math.max(m.fang, m.hide, m.core);
  const top = MAT_IDS.filter((k) => m[k] === most);
  const series: Series = top.length > 1 ? 'mix' : top[0]!;
  const rank: Rank = count >= tune.rank3 ? 3 : count >= tune.rank2 ? 2 : 1;
  return { id: `${series}${rank}`, series, rank, count };
}

/** 系統ごとの、変わり種の数 */
export const fineCount = (fine: FineMats, mat: MatId): number => Object.values(fine[mat]).reduce((s, n) => s + n, 0);

/** 大釜に入れられる素材。変わり種は2つ分。負けたら種類ごとに半分（切り上げ） */
export function potMats(run: Run): Mats {
  const m = { ...run.mats };
  for (const k of MAT_IDS) m[k] += 2 * fineCount(run.fine, k);
  if (!run.win) for (const k of MAT_IDS) m[k] = Math.ceil(m[k] / 2);
  return m;
}
