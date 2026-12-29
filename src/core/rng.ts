/** シード付き乱数（mulberry32）。状態は run.r に持つ */
export interface HasRng {
  r: number;
}

export function rnd(s: HasRng): number {
  s.r = (s.r + 0x6d2b79f5) | 0;
  let t = Math.imul(s.r ^ (s.r >>> 15), 1 | s.r);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function pick<T>(s: HasRng, list: readonly T[]): T {
  return list[Math.floor(rnd(s) * list.length)]!;
}
