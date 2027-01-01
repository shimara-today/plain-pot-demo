/** 背景の部品を、文字や札と重ならない所に置く計算。Phaser を使わないので、テストと tools からも読める */

/** 背景の絵の1マス */
export const CELL = 20;
/** forest.png の、地面が始まる段 */
export const GROUND_ROW = 41;

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** これより近ければ、重なっているとみなす */
const MARGIN = 14;

/** 2つの四角が、gap より近いか。gap が負なら、その分までの重なりを許す */
export const hits = (a: Rect, b: Rect, gap = MARGIN): boolean => a.x < b.x + b.width + gap && b.x < a.x + a.width + gap && a.y < b.y + b.height + gap && b.y < a.y + a.height + gap;

/** 部品の形を囲む四角。木は上が細いので、3つに分ける */
export function shapeOf({ x, y, width, height }: Rect, tree: boolean): Rect[] {
  if (!tree) return [{ x, y, width, height }];
  return [0.4, 0.75, 1].map((wide, i) => ({ x: x + (width * (1 - wide)) / 2, y: y + (height * i) / 3, width: width * wide, height: height / 3 }));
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
    const rect = (n: number): Rect => ({ x: p.spots[n]![0], y: p.spots[n]![1], width: p.w, height: p.h });
    const free = (n: number): boolean => isFree(shapeOf(rect(n), !!p.tree), taken);
    const at = was ? (was[i] != null && free(was[i]!) ? was[i]! : -1) : p.spots.findIndex((_, n) => free(n));
    if (at < 0) return null;
    if (p.solo) taken.push(rect(at));
    return at;
  });
}
