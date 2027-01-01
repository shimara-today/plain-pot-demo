/** 文字が、札、板、画面からはみ出したり、他の文字と重なったりしていないかを調べる。自動検査が使う */
import Phaser from 'phaser';
import { H, W } from '../theme.ts';
import { SLACK } from './fitting.ts';
import { hits } from './spots.ts';
import { Tile } from './Tile.ts';

type Box = Phaser.Geom.Rectangle;
interface Words {
  text: string;
  box: Box;
  /** 乗っている札 */
  tile: Tile | null;
  /** 縮めた倍率 */
  scale: number;
  /** 同じまとまりの文字は、重なりを調べない */
  group: Phaser.GameObjects.GameObject;
}

/** これより縮めた文字は、スマホで読めない。文を短くする */
const SMALLEST = 0.7;

const inside = (a: Box, b: Box): boolean => a.left >= b.left - SLACK && a.right <= b.right + SLACK && a.top >= b.top - SLACK && a.bottom <= b.bottom + SLACK;
const meets = (a: Box, b: Box): boolean => hits(a, b, -SLACK);

/** 札の大きさ。中の物は含めない */
const sizeOf = (x: Tile): Box => new Phaser.Geom.Rectangle(x.x - x.width / 2, x.y - x.height / 2, x.width, x.height);

function wordsIn(o: Phaser.GameObjects.GameObject, tile: Tile | null, group: Phaser.GameObjects.GameObject, scale = 1): Words[] {
  if (o instanceof Phaser.GameObjects.Text) {
    if (!o.visible || !o.text.trim()) return [];
    const box = o.getBounds();
    // 字の上下の空きを除く
    const cut = box.height * 0.2;
    box.y += cut;
    box.height -= 2 * cut;
    return [{ text: o.text, box, tile, group, scale: scale * o.scaleX }];
  }
  if (!(o instanceof Phaser.GameObjects.Container) || !o.visible) return [];
  const on = o instanceof Tile ? o : tile;
  return o.list.flatMap((x) => wordsIn(x, on, o, scale * o.scaleX));
}

/** 演出の物（depth が8以上）は除く */
const FLOAT = 8;

export function spills(all: readonly Phaser.GameObjects.GameObject[]): string[] {
  const list = all.filter((o) => ((o as { depth?: number }).depth ?? 0) < FLOAT);
  const tiles = list.filter((o): o is Tile => o instanceof Tile && o.visible);
  // 札の上に直接置いた文字も、札に乗っている物として調べる
  const words = list.flatMap((o) => wordsIn(o, null, o)).map((a) => ({ ...a, tile: a.tile ?? tiles.find((x) => inside(a.box, sizeOf(x))) ?? null }));
  const panels = list.filter((o): o is Phaser.GameObjects.Polygon => o instanceof Phaser.GameObjects.Polygon && o.width > 200 && o.height > 60).map((o) => o.getBounds());
  const screen = new Phaser.Geom.Rectangle(0, 0, W, H);
  const out: string[] = [];
  words.forEach((a, i) => {
    const say = (what: string) => out.push(`「${a.text.replaceAll('\n', '/')}」${what}`);
    if (!inside(a.box, screen)) say('が画面の外');
    // 素材の数は、絵と一緒に縮めてある
    if (a.scale < SMALLEST && !/^[+×]?\d+$/.test(a.text)) say(`が小さすぎる（${Math.round(a.scale * 100)}％）`);
    if (a.tile && !inside(a.box, sizeOf(a.tile))) say(`が札 ${a.tile.id} の外`);
    if (!a.tile) {
      const under = tiles.find((x) => meets(a.box, sizeOf(x)));
      if (under) say(`が札 ${under.id} と重なる`);
      if (panels.some((p) => meets(a.box, p) && !inside(a.box, p))) say('が板の外');
    }
    for (const b of words.slice(i + 1)) if (a.group !== b.group && a.tile === b.tile && meets(a.box, b.box)) say(`が「${b.text.replaceAll('\n', '/')}」と重なる`);
  });
  return out;
}
