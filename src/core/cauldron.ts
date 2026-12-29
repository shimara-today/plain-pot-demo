import { RANK2_AT, RANK3_AT, type Rank, type RelicId, type Series } from './data/relics.ts';
import { MAT_IDS, type Mats, type Run } from './types.ts';

export interface RelicResult {
  id: RelicId;
  series: Series;
  rank: Rank;
  count: number;
}

/** 素材から決まるレリック。素材がなければ null */
export function relicOf(m: Mats): RelicResult | null {
  const count = m.fang + m.hide + m.core;
  if (!count) return null;
  const most = Math.max(m.fang, m.hide, m.core);
  const top = MAT_IDS.filter((k) => m[k] === most);
  const series: Series = top.length > 1 ? 'mix' : top[0]!;
  const rank: Rank = count >= RANK3_AT ? 3 : count >= RANK2_AT ? 2 : 1;
  return { id: `${series}${rank}`, series, rank, count };
}

/** 大釜に入る素材。負けたら種類ごとに半分（切り上げ） */
export function potMats(run: Run): Mats {
  const m = { ...run.mats };
  if (!run.win) for (const k of MAT_IDS) m[k] = Math.ceil(m[k] / 2);
  return m;
}
