/** 文字をどこまで広げてよいかと、縮める割合を決める。Phaser を使わないので、テストからも読める */

export interface Limits {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
export interface Item {
  /** 基準の点。縮めても動かない */
  x: number;
  y: number;
  w: number;
  h: number;
  /** 基準の点が、文字のどこにあるか。0 左か上、1 右か下 */
  ox: number;
  oy: number;
  /** 字の上下の空き */
  cut: number;
  /** 乗っている札 */
  tile: Limits | null;
}

/** これより小さいはみ出しは、見て分からない */
export const SLACK = 6;
/** 縮め始める、はみ出しの大きさ。SLACK より小さくして、調べる時に引っかからないようにする */
const START = 1;
/** 縮める時に、端との間に空ける幅 */
const PAD = 12;
/** 隣の文字や札との間に空ける幅 */
const GAP = 16;

/** 文字の範囲。字の上下の空きは除く */
const boxOf = ({ x, y, w, h, ox, oy, cut }: Item): Limits => ({ left: x - w * ox, right: x + w * (1 - ox), top: y - h * oy + cut, bottom: y + h * (1 - oy) - cut });
const holds = (a: Limits, x: number, y: number): boolean => x >= a.left && x <= a.right && y >= a.top && y <= a.bottom;
const sameRow = (a: Limits, b: Limits): boolean => a.top < b.bottom - SLACK && b.top < a.bottom - SLACK;
const area = (a: Limits): number => (a.right - a.left) * (a.bottom - a.top);

/** 文字ごとの、はみ出してはいけない範囲。はみ出していない側は、どこまでも広げてよい事にする */
export function limitsOf(items: readonly Item[], tiles: readonly Limits[], panels: readonly Limits[], screen: Limits): Limits[] {
  const boxes = items.map(boxOf);
  const on = items.map(({ x, y, tile }) => tile ?? tiles.find((t) => holds(t, x, y)) ?? null);
  const out = items.map(({ x, y }, i): Limits => {
    const box = boxes[i]!;
    const around = on[i] ?? panels.filter((p) => holds(p, x, y)).sort((a, b) => area(a) - area(b))[0] ?? screen;
    return {
      left: box.left < around.left - START ? around.left + PAD : -Infinity,
      right: box.right > around.right + START ? around.right - PAD : Infinity,
      top: box.top < around.top - START ? around.top + PAD : -Infinity,
      bottom: box.bottom > around.bottom + START ? around.bottom - PAD : Infinity,
    };
  });
  // 札に乗っていない文字は、横の札に重ねない
  boxes.forEach((box, i) => {
    if (on[i]) return;
    for (const t of tiles) {
      if (!sameRow(box, t)) continue;
      if (t.left > items[i]!.x && box.right > t.left + START) out[i]!.right = Math.min(out[i]!.right, t.left - GAP);
      if (t.right < items[i]!.x && box.left < t.right - START) out[i]!.left = Math.max(out[i]!.left, t.right + GAP);
    }
  });
  // 隣の文字。重なりの浅い向きで分ける。横に並ぶ両方とも動かせる時は、重なりの真ん中で分ける
  boxes.forEach((a, i) =>
    boxes.forEach((b, j) => {
      if (i === j || on[i] !== on[j]) return;
      const deepX = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const deepY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (deepX <= SLACK || deepY <= SLACK) return;
      if (deepX <= deepY || Math.abs(items[i]!.y - items[j]!.y) < SLACK) {
        if (a.left + a.right >= b.left + b.right) return;
        const [free, other] = [items[i]!.ox < 1, items[j]!.ox > 0];
        const mid = (a.right + b.left) / 2;
        if (free) out[i]!.right = Math.min(out[i]!.right, (other ? mid : b.left) - GAP / 2);
        if (other) out[j]!.left = Math.max(out[j]!.left, (free ? mid : a.right) + GAP / 2);
      } else if (a.top + a.bottom < b.top + b.bottom && items[j]!.oy > 0) out[j]!.top = Math.max(out[j]!.top, a.bottom);
      else if (a.top + a.bottom < b.top + b.bottom) out[i]!.bottom = Math.min(out[i]!.bottom, b.top);
    }),
  );
  return out;
}

/** 範囲に収めるための倍率。1なら、そのまま */
export function scaleIn({ x, y, w, h, ox, oy }: Item, to: Limits): number {
  const s = Math.min(1, (x - to.left) / (w * ox || 1), (to.right - x) / (w * (1 - ox) || 1), (y - to.top) / (h * oy || 1), (to.bottom - y) / (h * (1 - oy) || 1));
  // 基準の点が範囲の外にあれば、縮めても直らない
  return s > 0.3 ? s : 1;
}
