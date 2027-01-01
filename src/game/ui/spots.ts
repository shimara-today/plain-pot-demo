/** 背景の部品を、文字や札と重ならない所に置く計算。Phaser を使わないので、テストからも読める */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** これより近ければ、重なっているとみなす */
const MARGIN = 14;

const hits = (a: Rect, b: Rect): boolean => a.x < b.x + b.w + MARGIN && b.x < a.x + a.w + MARGIN && a.y < b.y + b.h + MARGIN && b.y < a.y + a.h + MARGIN;

/** 部品の形を囲む四角。木は上が細いので、3つに分ける */
export function shapeOf({ x, y, w, h }: Rect, tree: boolean): Rect[] {
  if (!tree) return [{ x, y, w, h }];
  return [0.4, 0.75, 1].map((wide, i) => ({ x: x + (w * (1 - wide)) / 2, y: y + (h * i) / 3, w: w * wide, h: h / 3 }));
}

export const isFree = (shape: readonly Rect[], content: readonly Rect[]): boolean => !shape.some((s) => content.some((c) => hits(s, c)));

/** 背景の部品1つ。spots は、置いてよい所の左上。先の物ほど優先する */
export interface Prop {
  w: number;
  h: number;
  tree?: boolean;
  /** 後に置く部品も、これを避ける */
  solo?: boolean;
  spots: readonly (readonly [x: number, y: number])[];
}

/**
 * 部品ごとに、置く所の番号を決める。置けなければ null。
 * was は前に決めた物。同じ画面にいる間は動かさず、重なるようになったら消したままにする
 */
export function arrange(props: readonly Prop[], content: readonly Rect[], was?: readonly (number | null)[]): (number | null)[] {
  const taken = [...content];
  return props.map((p, i) => {
    const free = (n: number): boolean => {
      const [x, y] = p.spots[n]!;
      return isFree(shapeOf({ x, y, w: p.w, h: p.h }, !!p.tree), taken);
    };
    const at = was ? (was[i] != null && free(was[i]!) ? was[i]! : -1) : p.spots.findIndex((_, n) => free(n));
    if (at < 0) return null;
    if (p.solo) taken.push({ x: p.spots[at]![0], y: p.spots[at]![1], w: p.w, h: p.h });
    return at;
  });
}
