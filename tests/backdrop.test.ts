import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { BG_KEYS } from '../src/assets/manifest.ts';
import { C } from '../src/game/theme.ts';
import { arrange, isFree, shapeOf, type Prop } from '../src/game/ui/spots.ts';
import { BACKDROPS } from '../tools/assets/bg.ts';
import { png } from '../tools/png.ts';

const box: Prop = { w: 100, h: 100, spots: [[0, 0], [500, 0]] };

test('重ならなければ最初の場所、重なれば次の場所に置く。どこも空いていなければ置かない', () => {
  expect(arrange([box], [])).toEqual([0]);
  expect(arrange([box], [{ x: 50, y: 50, width: 10, height: 10 }])).toEqual([1]);
  expect(arrange([box], [{ x: 50, y: 50, width: 600, height: 10 }])).toEqual([null]);
  // 触れていなくても、近すぎれば避ける
  expect(arrange([box], [{ x: 105, y: 0, width: 10, height: 10 }])).toEqual([1]);
});

test('同じ画面にいる間は動かない。重なったら消え、空いても戻らない', () => {
  const block = { x: 50, y: 50, width: 10, height: 10 };
  expect(arrange([box], [], [1])).toEqual([1]);
  expect(arrange([box], [block], [0])).toEqual([null]);
  expect(arrange([box], [], [null])).toEqual([null]);
});

test('月の上には、木を重ねない', () => {
  const moon: Prop = { w: 50, h: 50, solo: true, spots: [[20, 20]] };
  expect(arrange([moon, box], [])).toEqual([0, 1]);
  expect(arrange([box, { ...moon, solo: false }], [])).toEqual([0, 0]);
});

test('木は上が細いので、先の横には文字があってよい', () => {
  const tree = shapeOf({ x: 0, y: 0, width: 300, height: 300 }, true);
  const beside = { x: 230, y: 10, width: 60, height: 40 };
  expect(isFree(tree, [beside])).toBe(true);
  expect(isFree(tree, [{ ...beside, y: 250 }])).toBe(false);
});

test('背景の絵は、tools/assets/bg.ts で描いた物と同じ', () => {
  expect(Object.keys(BACKDROPS)).toEqual([...BG_KEYS]);
  for (const [name, draw] of Object.entries(BACKDROPS)) expect(readFileSync(`public/assets/bg/${name}.png`).equals(png(draw())), name).toBe(true);
});

/** 明るさの比。WCAG の式 */
function contrast(a: number, b: number): number {
  const light = (c: number) => {
    const [r, g, bl] = [16, 8, 0].map((s) => {
      const v = ((c >> s) & 255) / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

test('地の絵のどこに文字が載っても読める。一番暗い文字の色でも4.5対1以上', () => {
  for (const name of ['forest', 'wall']) for (const color of new Set(BACKDROPS[name]!().px)) for (const text of [C.hot, C.ok, C.mut]) expect(contrast(color, text), `${name} ${color.toString(16)}`).toBeGreaterThan(4.5);
});
