import type { GearId } from './gear.ts';

/** 装備の数値。0 はその効果がないこと */
export interface GearNumbers {
  atk: number;
  /** 敵全体への攻撃 */
  all: number;
  block: number;
  heal: number;
  /** 使うと増えるトゲ */
  thorns: number;
  /** 耐久 */
  d: number;
}

/** 煮ごとに持つ、変えられる数値。デバッグ画面で差し替える */
export interface Tune {
  /** 1煮の戦の数（最後は必ずドラゴン） */
  fights: number;
  heroHp: number;
  /** 勝つたびに回復する体力 */
  winHeal: number;
  /** このターン数を超えると、敵の攻撃が1ターンごとに1ずつ上がる */
  rageAfter: number;
  /** 周ごとの、敵の体力と攻撃の倍率 */
  stews: { hp: number; atk: number }[];
  /** 修繕に使う素材の数（1か2） */
  repairCost: number;
  /** 修繕するたびに増える最大耐久 */
  repairBonus: number;
  /** ★2、★3 に必要な素材の数 */
  rank2: number;
  rank3: number;
  /** 1なら、装備を捨てた時と入れ替えた時に「残りの耐久+1」だけ回復する */
  discardHeal: number;
  /** 次の煮の前に戻る体力（減った分の％） */
  stewHeal: number;
  /** 1煮目、2煮目の後に引き継ぐ装備の数 */
  carry: number[];
  /** 流儀の数値 */
  style: {
    guardBlock: number;
    guardThorns: number;
    bloodHeal: number;
    bloodHpDown: number;
    staffAll: number;
    smithBonus: number;
    fistAtk: number;
    fistSlots: number;
    /** 壊れる一振りの倍率 */
    lastMult: number;
  };
  gear: Record<GearId, GearNumbers>;
}

const gear = (n: Partial<GearNumbers>): GearNumbers => ({ atk: 0, all: 0, block: 0, heal: 0, thorns: 0, d: 3, ...n });

export const DEFAULT_TUNE: Tune = {
  fights: 7,
  heroHp: 44,
  winHeal: 0,
  rageAfter: 10,
  stews: [
    { hp: 1.15, atk: 1 },
    { hp: 1.3, atk: 1.1 },
    { hp: 1.45, atk: 1.2 },
  ],
  repairCost: 2,
  repairBonus: 1,
  rank2: 4,
  rank3: 7,
  discardHeal: 1,
  stewHeal: 80,
  carry: [1, 2],
  style: {
    guardBlock: 2,
    guardThorns: 2,
    bloodHeal: 2,
    bloodHpDown: 10,
    staffAll: 2,
    smithBonus: 1,
    fistAtk: 4,
    fistSlots: 5,
    lastMult: 2,
  },
  gear: {
    sword: gear({ atk: 6 }),
    shield: gear({ block: 8 }),
    wand: gear({ all: 4 }),
    spike: gear({ atk: 3, block: 6, thorns: 1 }),
    flame: gear({ atk: 12 }),
    tonic: gear({ heal: 8, block: 3 }),
    leather: gear({ atk: 7, d: 6 }),
    flint: gear({ atk: 8, all: 3 }),
    tusk: gear({ block: 8, thorns: 2 }),
    cinder: gear({ block: 7, all: 4 }),
    bone: gear({ all: 7 }),
    pray: gear({ all: 3, heal: 5 }),
    needle: gear({ block: 10, thorns: 3 }),
    blaze: gear({ atk: 18 }),
    blood: gear({ atk: 8, heal: 6 }),
    /** 素手。壊れない */
    fist: gear({ atk: 3, d: 0 }),
  },
};

const LIMITS: Record<string, [min: number, max: number]> = {
  fights: [2, 12],
  heroHp: [1, 999],
  rageAfter: [1, 99],
  repairCost: [1, 2],
  rank2: [2, 99],
  rank3: [3, 99],
  discardHeal: [0, 1],
  stewHeal: [0, 100],
  fistSlots: [3, 6],
  lastMult: [1, 9],
  d: [1, 20],
};

/** 保存や貼り付けから読んだ値を、使える値に直す。読めない項目は初期値にする */
export function readTune(v: unknown): Tune {
  const merge = (base: unknown, from: unknown, key: string): unknown => {
    if (typeof base === 'number') {
      if (typeof from !== 'number' || !Number.isFinite(from)) return base;
      const [min, max] = key === 'mult' ? [0.1, 10] : (LIMITS[key] ?? [0, 999]);
      const n = Math.min(max, Math.max(min, from));
      return key === 'mult' ? n : Math.round(n);
    }
    const src = (from ?? {}) as Record<string, unknown>;
    if (Array.isArray(base)) return base.map((b, i) => merge(b, src[i], 'stew'));
    return Object.fromEntries(Object.entries(base as object).map(([k, b]) => [k, merge(b, src[k], key === 'stew' ? 'mult' : k)]));
  };
  // 以前は、煮ごとの倍率を laps と呼んでいた
  const old = v as { laps?: unknown; stews?: unknown } | null;
  const t = merge(DEFAULT_TUNE, old?.laps && !old.stews ? { ...old, stews: old.laps } : v, '') as Tune;
  t.gear.fist.d = 0;
  return t;
}

/** 初期値から変えた所だけを取り出す。readTune で元に戻せる */
export function changedOnly(t: Tune): Partial<Tune> {
  const diff = (base: unknown, now: unknown): unknown => {
    if (JSON.stringify(base) === JSON.stringify(now)) return undefined;
    if (typeof base !== 'object' || Array.isArray(base)) return now;
    const entries = Object.entries(base as object).map(([k, b]) => [k, diff(b, (now as Record<string, unknown>)[k])]);
    return Object.fromEntries(entries.filter(([, v]) => v !== undefined));
  };
  return (diff(DEFAULT_TUNE, t) ?? {}) as Partial<Tune>;
}
