/**
 * 文字を、乗っている札、板、画面と、隣の文字に合わせて縮める。
 * 言語ごとに文の長さが違うので、画面を描いた後にまとめて行う。はみ出していない文字は変えない。
 * 縮めすぎた物は、通しプレイが見つける（spill.ts）
 */
import Phaser from 'phaser';
import { H, W } from '../theme.ts';
import { Rich } from './rich.ts';
import { Tile } from './Tile.ts';
import { limitsOf, scaleIn, type Item, type Limits } from './fitting.ts';

type Shown = Phaser.GameObjects.Text | Rich;
interface Found extends Item {
  object: Shown;
}

const sizeOf = (x: { x: number; y: number; width: number; height: number }) => ({ left: x.x - x.width / 2, right: x.x + x.width / 2, top: x.y - x.height / 2, bottom: x.y + x.height / 2 });

/** 中の文字を、置いた基準の点と一緒に集める */
function find(o: Phaser.GameObjects.GameObject, dx: number, dy: number, tile: Limits | null): Found[] {
  const text = o instanceof Phaser.GameObjects.Text;
  if (text || o instanceof Rich) {
    if (!o.visible || (text && !o.text.trim())) return [];
    const [w, h] = [o.width * o.scaleX, o.height * o.scaleY];
    return [{ object: o, x: dx + o.x, y: dy + o.y, w, h, ox: text ? o.originX : o.ox, oy: text ? o.originY : o.oy, cut: text ? h * 0.2 : 4, tile }];
  }
  if (!(o instanceof Phaser.GameObjects.Container) || !o.visible || o.scaleX !== 1) return [];
  const on = o instanceof Tile ? sizeOf(o) : tile;
  return o.list.flatMap((x) => find(x, dx + o.x, dy + o.y, on));
}

export function tuck(list: readonly Phaser.GameObjects.GameObject[]): void {
  const tiles = list.filter((o): o is Tile => o instanceof Tile && o.visible).map(sizeOf);
  const panels = list.filter((o): o is Phaser.GameObjects.Polygon => o instanceof Phaser.GameObjects.Polygon && o.width > 200 && o.height > 60).map(sizeOf);
  const found = list.flatMap((o) => find(o, 0, 0, null));
  const limits = limitsOf(found, tiles, panels, { left: 0, right: W, top: 0, bottom: H });
  found.forEach((x, i) => {
    const s = scaleIn(x, limits[i]!);
    if (s < 1) x.object.setScale(x.object.scaleX * s);
  });
}
