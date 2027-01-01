/** 表紙の絵。大釜に寄った画を、126×100のマスに描く（5倍で630×500）。色はゲームの18色 */
import { PALETTE, css } from '../src/game/theme.ts';

/** ページの中で動かすので、外の物は使わない */
export function paint(colors: string[]): void {
  const [K, P, L, G, M, W, , R, O, , , Y, , GR, , , , LG] = colors as [string, ...string[]];
  const c = document.querySelector('canvas')!.getContext('2d')!;
  const rect = (x: number, y: number, w: number, h: number, color: string): void => {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  const oval = (cx: number, cy: number, rx: number, ry: number, color: string): void => {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
      const t = (y + 0.5 - cy) / ry;
      if (Math.abs(t) > 1) continue;
      const half = rx * Math.sqrt(1 - t * t);
      rect(cx - half, y, half * 2, 1, color);
    }
  };
  const flame = (x: number, height: number): void => {
    for (let i = 0; i < height; i++) {
      const k = i / height;
      const wide = Math.max(1, Math.round(18 * (1 - k * k)));
      const at = x + Math.round(Math.sin(i * 0.7 + x) * k * 2);
      const y = 103 - i;
      rect(at - wide / 2, y, wide, 1, R!);
      if (k < 0.65) rect(at - wide * 0.3, y, wide * 0.6, 1, O!);
      if (k < 0.4) rect(at - wide * 0.18, y, wide * 0.36, 1, Y!);
    }
  };
  const bubble = (x: number, y: number, size: number, color: string): void => {
    oval(x, y, size + 0.8, size + 0.8, K);
    oval(x, y, size, size, color);
    rect(x - size / 2, y - size / 2, 1, 1, W!);
  };
  const steam = (x: number, y: number, length: number): void => {
    for (let i = 0; i < length; i++) {
      c.globalAlpha = 0.5 * (1 - i / length);
      oval(x + Math.sin(i * 0.55 + x) * 3, y - i, 1 + i * 0.09, 0.9, M!);
    }
    c.globalAlpha = 1;
  };

  rect(0, 0, 126, 100, K);
  for (const [x, y] of [[6, 8], [22, 40], [58, 4], [92, 10], [118, 30], [110, 6], [8, 30], [34, 12], [100, 44], [14, 56]]) rect(x!, y!, 1, 1, L!);
  [30, 22, 16, 14, 18, 24, 32].forEach((height, i) => flame(10 + i * 18, height));

  // 胴。w は口の半分の幅
  const [cx, top, w, depth] = [63, 34, 53, 62];
  for (let i = 0; i < depth; i++) {
    const t = i / depth;
    const half = w * (t < 0.35 ? 1 + t * 0.28 : 1.1 - ((t - 0.35) / 0.65) ** 2 * 0.5);
    rect(cx - half - 1, top + i, half * 2 + 2, 1, K);
    rect(cx - half, top + i, half * 2, 1, L!);
    rect(cx - half * 0.55, top + i, half * 1.55, 1, P!);
    rect(cx - half * 0.82, top + i, Math.max(2, half * 0.1), 1, G!);
  }
  rect(cx - w * 0.62, top + depth, w * 1.24, 2, K);
  // 取っ手
  for (const side of [-1, 1]) {
    const x = cx + side * (w + 6);
    oval(x, top + 12, 6, 8, K);
    oval(x, top + 12, 5, 7, G!);
    oval(x, top + 12, 2.5, 4.5, K);
  }
  // 口と煮汁
  oval(cx, top, w + 5, w * 0.26 + 3, K);
  oval(cx, top, w + 4, w * 0.26 + 2, G!);
  oval(cx, top - 1, w + 3, w * 0.26, M!);
  oval(cx, top, w, w * 0.26 - 2, K);
  oval(cx, top + 1, w - 2, w * 0.26 - 3.5, GR!);
  oval(46, 34, 14, 4, LG!);
  for (const [x, y, size, color] of [[34, 29, 6, GR], [50, 23, 3, LG], [88, 31, 5, LG], [74, 27, 2, GR], [96, 22, 2, GR], [22, 20, 2, LG]] as const) bubble(x, y, size, color!);
  // 浮かぶ牙
  for (let i = 0; i < 10; i++) {
    const wide = 1 + Math.floor(i * 0.7);
    rect(68 - wide / 2 - 1, 23 + i, wide + 2, 1, K);
    rect(68 - wide / 2, 23 + i, wide, 1, W!);
  }
  steam(30, 20, 18);
  steam(60, 18, 18);
  steam(92, 18, 14);
}

export const COLORS = PALETTE.map(css);
