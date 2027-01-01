/**
 * 背景を、地になる2枚と、上に置く部品に分けて描く。1マスは、画面では20px。
 * 使い方：node tools/assets/bg.ts [書き出し先]（なければ public/assets/bg）
 * 部品の置き場所は src/game/ui/backdrop.ts。文字や札と重なる部品は、ゲームが動かすか消す。
 * 地の上には文字が直接載るので、共通の18色を暗い紺に混ぜて、暗さをそろえる。
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { C as THEME } from '../../src/game/theme.ts';
import { GROUND_ROW } from '../../src/game/ui/spots.ts';
import { Grid, mix, png } from '../png.ts';

const W = 96;
const H = 54;
const INK = THEME.bg;
const on = (color: number, t: number): number => mix(INK, color, t);
const NAVY = THEME.panel2;
const TEAL = 0x2f6f70;

const C = {
  near: mix(INK, 0x000000, 0.38),
  far: on(TEAL, 0.3),
  hills: on(TEAL, 0.13),
  ground: on(NAVY, 0.28),
  moon: on(THEME.mut, 0.5),
  crater: on(THEME.mut, 0.38),
  tent: on(0x8f6244, 0.45),
  pot: on(NAVY, 0.3),
  rim: on(NAVY, 0.7),
  fire: on(THEME.danger, 0.75),
  flame: on(THEME.gold, 0.8),
  soup: on(0xdba062, 0.55),
};

/** 夜の空、遠くの森、地面。地面は GROUND_ROW から */
function forest(): Grid {
  const g = new Grid(W, H, INK);
  for (let i = 0; i < 7; i++) g.rect(0, i * 6, W, 6, on(NAVY, 0.03 + i * 0.03));
  for (let x = 0; x < W; x++) {
    const top = 36 - Math.round(1.6 * Math.sin(x / 9) + 1.2 * Math.sin(x / 4 + 1) + ((x * 7) % 3));
    g.rect(x, top, 1, GROUND_ROW - top, C.hills);
  }
  g.rect(0, GROUND_ROW, W, H - GROUND_ROW, C.ground);
  return g;
}

/** 石の壁と床。壁は上ほど暗い */
function wall(): Grid {
  const g = new Grid(W, H, on(NAVY, 0.22));
  for (let y = 0, row = 0; y < 45; y += 6, row++) {
    const stone = on(NAVY, 0.06 + row * 0.013);
    for (let x = row % 2 ? -6 : 1; x < W; x += 13) g.rect(x, y + 1, 12, 5, stone);
  }
  g.rect(0, 45, W, H - 45, mix(INK, 0x000000, 0.2));
  return g;
}

/** 3段の木 */
function tree(w: number, h: number, color: number): Grid {
  const g = new Grid(w, h);
  const mid = (w - 1) / 2;
  const tier = Math.ceil(h / 3);
  g.rows(0, h, (i) => {
    const r = Math.max(0, (mid * (i - Math.floor(i / tier) * tier * 0.24)) / (h - 1 - tier * 0.48));
    return [mid - Math.min(mid, r), mid + Math.min(mid, r)];
  }, color);
  return g;
}

/** 先のとがった炎を並べる。tips は、先の位置、高さ、根元の幅の半分 */
function fire(g: Grid, bottom: number, tips: readonly (readonly [x: number, h: number, half: number])[], color: number): void {
  for (const [x, h, half] of tips) g.rows(bottom - h, h, (i) => [x - (half * i) / h, x + (half * i) / h], color);
}

function moon(): Grid {
  const g = new Grid(9, 9);
  g.disc(4, 4, 4.3, 4.3, C.moon);
  g.rect(2, 3, 2, 2, C.crater);
  g.rect(5, 5, 2, 1, C.crater);
  return g;
}

function tent(): Grid {
  const g = new Grid(23, 17);
  g.rows(0, 17, (i) => [11 - i * 0.66, 11 + i * 0.66], C.tent);
  g.rows(6, 11, (i) => [11 - i * 0.28, 11 + i * 0.28], C.near);
  return g;
}

/** 火にかけた小釜 */
function campfire(): Grid {
  const g = new Grid(11, 9);
  g.rect(0, 0, 11, 1, C.rim);
  g.rows(1, 5, (i) => [1 + Math.max(0, i - 2), 9 - Math.max(0, i - 2)], C.pot);
  fire(g, 9, [[2, 4, 2], [5, 5, 3], [8, 4, 2]], C.fire);
  fire(g, 9, [[4, 2, 1], [6, 2, 1]], C.flame);
  return g;
}

function cauldron(): Grid {
  const g = new Grid(17, 11);
  g.rows(2, 7, (i) => [1 + Math.max(0, i - 3), 15 - Math.max(0, i - 3)], C.pot);
  g.rect(1, 0, 15, 3, C.rim);
  g.rect(0, 1, 17, 1, C.rim);
  g.rect(3, 1, 11, 1, C.soup);
  fire(g, 11, [[5, 3, 2], [8, 4, 3], [12, 3, 2]], C.fire);
  fire(g, 11, [[7, 2, 1], [10, 2, 1]], C.flame);
  return g;
}

/** ファイル名と、描いた絵 */
export const BACKDROPS: Record<string, () => Grid> = {
  forest,
  wall,
  tree_near: () => tree(31, 39, C.near),
  tree_far: () => tree(19, 25, C.far),
  tree_small: () => tree(9, 12, C.far),
  moon,
  tent,
  campfire,
  cauldron,
};

if (process.argv[1]?.endsWith('bg.ts')) {
  const out = process.argv[2] ?? 'public/assets/bg';
  mkdirSync(out, { recursive: true });
  for (const [name, draw] of Object.entries(BACKDROPS)) writeFileSync(join(out, `${name}.png`), png(draw()));
  console.log(`${out} に${Object.keys(BACKDROPS).length}枚書き出しました`);
}
