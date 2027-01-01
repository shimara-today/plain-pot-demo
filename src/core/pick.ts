/** 小釜に入れた素材と、選んだ装備から、できることを決める。画面は、ここが返した物に文章と位置を付けるだけ */
import { afterMix, afterReforge, afterRepair, canDrink, canMix, canRepair, crafted, gearFull, haveMat, PICK_MAX, reforgeHeal, reforgeOf, releaseHeal, repairCost, repairHeal } from './camp.ts';
import { isJar, recipeOf, type GearId } from './data/gear.ts';
import { MAT_IDS, MAT_PAIRS, TRAIT_IDS, type Action, type FineMat, type Gear, type MatId, type Run, type TraitId } from './types.ts';

/** 小釜に入れた素材1つ。まだ使っていない */
export type Picked = Pick<FineMat, 'mat'> & Partial<FineMat>;

export interface Choice {
  id: 'repair' | 'reforge' | 'mix' | 'craft' | 'drink';
  action: Action;
  /** 使う素材。入れた物のうち、ここにない物は手元に残る */
  used: readonly Picked[];
  /** 使った後の装備の見本。上出来は含まない。煮汁にはない */
  next?: Gear;
  /** 上限からあふれた耐久や、手放した装備の分の回復 */
  heal?: number;
}

/** 系統の、まだ入れていない数 */
export const leftAll = (run: Run, picked: readonly Picked[], mat: MatId): number => haveMat(run, mat) - picked.filter((p) => p.mat === mat).length;

/** 系統と性質ごとの、まだ入れていない数。trait がなければ普通の物 */
export const leftOf = (run: Run, picked: readonly Picked[], mat: MatId, trait?: TraitId): number =>
  (trait ? (run.fine[mat][trait] ?? 0) : run.mats[mat]) - picked.filter((p) => p.mat === mat && p.trait === trait).length;

/** この系統の素材を、もう1つ入れられるか */
export const canAdd = (run: Run, picked: readonly Picked[], mat: MatId): boolean => picked.length < PICK_MAX && leftAll(run, picked, mat) > 0;

/** 入れた同じ系統の素材のうち、鍛錬か合成で使う物。to は、できる装備 */
function usedFor(run: Run, picked: readonly Picked[], to: GearId): Picked[] {
  const cost = repairCost(run);
  const fine = picked.filter((p) => p.trait);
  const plain = picked.filter((p) => !p.trait);
  // 壺には補正が付かないので、普通の物から使う
  return isJar(to) ? [...plain, ...fine].slice(0, cost) : [...fine, ...plain].slice(0, Math.max(cost, fine.length));
}

const traitsOf = (used: readonly Picked[]): TraitId[] => used.flatMap((p) => p.trait ?? []);

/** 入れた素材が、鍛錬か合成に足りているか */
export function enough(run: Run, picked: readonly Picked[]): boolean {
  const [a, b] = picked;
  return !!a && (!b || a.mat === b.mat) && picked.length >= repairCost(run);
}

/** 今の素材でできること。gear を選んでいれば、その装備にできること（作成は、枠が満杯なら入れ替え） */
export function choicesOf(run: Run, picked: readonly Picked[], gear?: Gear): Choice[] {
  const [a, b] = picked;
  if (!a) return [];
  const out: Choice[] = [];
  const full = gearFull(run);
  if (gear && enough(run, picked)) {
    const { mat } = a;
    const gearId = gear.id;
    if (canRepair(run, mat, gear)) {
      const used = usedFor(run, picked, gear.k);
      const traits = traitsOf(used);
      out.push({ id: 'repair', used, heal: repairHeal(run, gear), next: afterRepair(run, gear, traits), action: { type: 'repair', mat, gearId, traits } });
    }
    const to = reforgeOf(run, mat, gear);
    if (to) {
      const used = usedFor(run, picked, to);
      const traits = traitsOf(used);
      out.push({ id: 'reforge', used, heal: reforgeHeal(run, gear, to), next: afterReforge(run, gear, to, traits), action: { type: 'reforge', mat, gearId, traits } });
    }
  }
  if (!b) return out;
  const pair = { a: a.mat, b: b.mat, traitA: a.trait, traitB: b.trait };
  const traits = [a.trait, b.trait];
  if (gear && canMix(run, a.mat, b.mat, gear)) out.push({ id: 'mix', used: picked, heal: repairHeal(run, gear), next: afterMix(run, gear, a.mat, b.mat, traits), action: { type: 'mix', ...pair, gearId: gear.id } });
  const made = recipeOf(a.mat, b.mat);
  if (made && (gear || !full)) out.push({ id: 'craft', used: picked, heal: full && gear ? releaseHeal(run, gear) : 0, next: crafted(run, made, traits), action: { type: 'craft', ...pair, replaceId: full ? gear?.id : undefined } });
  if (!gear && canDrink(run)) out.push({ id: 'drink', used: picked, action: { type: 'drink', ...pair } });
  return out;
}

/** 装備から逆に引いた、できること1つ */
export interface Plan {
  id: 'repair' | 'reforge' | 'mix';
  /** 使う素材の系統 */
  mats: readonly MatId[];
  /** 釜に入れる素材。足りない物は普通の素材で埋めてある */
  picked: Picked[];
  /** 足りない素材。なければ、釜に入れて実行できる */
  short: { mat: MatId; have: number; need: number }[];
  /** 使った後の装備の見本。上出来は含まない */
  next: Gear;
}

/** 系統の素材を need 個選ぶ。普通の物から使い、足りない分だけ変わり種を足す */
function gather(run: Run, mat: MatId, need: number): Picked[] {
  const own = [undefined, ...TRAIT_IDS].flatMap((trait) => Array<Picked>(leftOf(run, [], mat, trait)).fill(trait ? { mat, trait } : { mat }));
  return Array.from({ length: need }, (_, i) => own[i] ?? { mat });
}

/** 装備にできることの全部。素材が足りない物も含む。捨てて作成するのは、作る物から考えるので含まない */
export function plansFor(run: Run, gear: Gear): Plan[] {
  const cost = repairCost(run);
  const sets: [mats: MatId[], need: number][] = [...MAT_IDS.map((m): [MatId[], number] => [[m], cost]), ...MAT_PAIRS.map(([a, b]): [MatId[], number] => [[a, b], 1])];
  return sets.flatMap(([mats, need]): Plan[] => {
    const picked = mats.flatMap((m) => gather(run, m, need));
    // 足りない素材があると仮定して、できることと見本を、素材から選ぶ時と同じ関数で決める
    const ample: Run = { ...run, mats: { fang: run.mats.fang + need, hide: run.mats.hide + need, core: run.mats.core + need } };
    const c = choicesOf(ample, picked, gear).find((x) => x.id === 'repair' || x.id === 'reforge' || x.id === 'mix');
    if (!c?.next) return [];
    const short = mats.map((mat) => ({ mat, have: haveMat(run, mat), need })).filter((x) => x.have < need);
    return [{ id: c.id as Plan['id'], mats, picked, short, next: c.next }];
  });
}
