import { expect, test } from 'vitest';
import { limitsOf, scaleIn, type Item, type Limits } from '../src/game/ui/fitting.ts';

const screen: Limits = { left: 0, right: 1000, top: 0, bottom: 500 };
const at = (x: number, w: number, o: Partial<Item> = {}): Item => ({ x, y: 100, w, h: 40, ox: 0, oy: 0.5, cut: 0, tile: null, ...o });
const scales = (items: Item[], tiles: Limits[] = [], panels: Limits[] = []) => {
  const limits = limitsOf(items, tiles, panels, screen);
  return items.map((x, i) => Number(scaleIn(x, limits[i]!).toFixed(2)));
};

test('収まっている文字は変えない', () => {
  expect(scales([at(10, 300), at(400, 300), at(990, 200, { ox: 1 })])).toEqual([1, 1, 1]);
});

test('札、板、画面からはみ出す文字を、基準の点を動かさずに縮める', () => {
  const box: Limits = { left: 100, right: 300, top: 50, bottom: 150 };
  // 左そろえは右の端まで、中央そろえは両側の近い方まで
  expect(scales([at(112, 352, { tile: box })])).toEqual([0.5]);
  expect(scales([at(200, 352, { ox: 0.5, tile: box })])).toEqual([0.5]);
  expect(scales([at(112, 352)], [], [box])).toEqual([0.5]);
  expect(scales([at(600, 776)])).toEqual([0.5]);
  // 縦にはみ出す文
  expect(scales([at(112, 100, { y: 60, oy: 0, h: 156, tile: box })])).toEqual([0.5]);
});

test('横の札や文字に重なる時は、その手前までにする', () => {
  expect(scales([at(0, 400)], [{ left: 216, right: 400, top: 50, bottom: 150 }])).toEqual([0.5]);
  expect(scales([at(0, 400), at(208, 100)])).toEqual([0.5, 1]);
  // 向き合う2つは、重なりの真ん中で分ける
  expect(scales([at(0, 300), at(500, 300, { ox: 1 })])).toEqual([0.81, 0.81]);
  // 違う行なら、そのまま
  expect(scales([at(0, 400), at(208, 100, { y: 200 })])).toEqual([1, 1]);
});

test('上の文字に重なる、折り返した文は、下へ収める', () => {
  const [name, about] = scales([at(0, 200, { y: 80 }), at(0, 200, { y: 150, h: 120 })]);
  expect(name).toBe(1);
  expect(about).toBeCloseTo(0.83, 1);
});
