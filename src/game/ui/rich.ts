import Phaser from 'phaser';
import { aboutOf } from '../../i18n/index.ts';
import { C, FONT, family, label, SIZE, type LabelOpts } from '../theme.ts';
import { linesOf, type Line } from './lines.ts';
import { bindTip } from './tip.ts';

/** 変わる数字の色 */
const NUM_COLOR = C.gold;
export interface RichOpts extends LabelOpts {
  /** 変わる数字の色。塗りの濃いボタンでは、文字と同じ色にする */
  num?: number;
  /** 用語に色を付けて、説明を出す。押せる札やボタンの中では false にする */
  tips?: boolean;
  /** 行の間隔。文字の大きさの何倍か */
  gap?: number;
  /** この高さに入らなければ、字を小さくして折り返し直す */
  high?: number;
}

let ruler: CanvasRenderingContext2D | null = null;
const widths = new Map<string, number>();
function widthOf(s: string, font: string): number {
  const key = font + s;
  let w = widths.get(key);
  if (w === undefined) {
    ruler ??= document.createElement('canvas').getContext('2d')!;
    ruler.font = font;
    w = ruler.measureText(s).width;
    widths.set(key, w);
  }
  return w;
}

/** ハートの輪郭。中心が 0,0 で、幅が1 */
const HEART = Array.from({ length: 24 }, (_, i) => {
  const a = (i / 24) * Math.PI * 2;
  return [(16 * Math.sin(a) ** 3) / 32, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 32 - 0.08];
});
function heart(scene: Phaser.Scene, x: number, y: number, size: number): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics({ x, y }).fillStyle(C.ok);
  return g.fillPoints(HEART.map(([px, py]) => new Phaser.Math.Vector2(px! * size, py! * size)), true);
}

/** 折り返した行に分ける */
function layout(text: string, o: RichOpts): Line[] {
  const size = o.size ?? 40;
  const font = `${o.display ? 'normal' : 'bold'} ${size}px ${family(o.display ? FONT.display : FONT.body)}`;
  return linesOf(text, o.wrap ?? Infinity, (s) => (s === '♡' ? size * 0.95 : widthOf(s, font)));
}

/** wrap と high に収まる大きさ。収まっていれば、そのまま */
function sizeFor(text: string, o: RichOpts): number {
  const first = o.size ?? SIZE.note;
  if (!o.high) return first;
  const fits = (size: number) => {
    const lines = layout(text, { ...o, size });
    return lines.length * size * (o.gap ?? 1.2) <= o.high! && lines.every((l) => l.w <= (o.wrap ?? Infinity) + 1);
  };
  let size = first;
  while (size > first * 0.7 && !fits(size)) size -= 2;
  return size;
}

/** 描かずに、行の数だけを調べる */
export const lineCount = (text: string, o: RichOpts = {}): number => layout(text, o).length;

/** 高さと幅が分かる、印付きの文 */
export class Rich extends Phaser.GameObjects.Container {
  /** 基準の点が、文のどこにあるか */
  readonly ox: number;
  readonly oy: number;

  constructor(scene: Phaser.Scene, x: number, y: number, text: string, o: RichOpts = {}) {
    super(scene, x, y);
    this.ox = o.ox ?? 0;
    this.oy = o.oy ?? 0.5;
    const size = sizeFor(text, o);
    const lines = layout(text, { ...o, size });
    const tips = o.tips ?? true;
    const high = size * (o.gap ?? 1.2);
    const w = Math.max(...lines.map((l) => l.w));
    const h = high * lines.length;
    const left = -w * this.ox;
    const top = -h * this.oy;
    const inner = o.align === 'center' || (!o.align && o.ox === 0.5) ? 0.5 : o.align === 'right' || o.ox === 1 ? 1 : 0;
    lines.forEach((line, i) => {
      let at = left + (w - line.w) * inner;
      const cy = top + high * (i + 0.5);
      for (let n = 0; n < line.atoms.length; n++) {
        const a = line.atoms[n]!;
        let { s, w: aw } = a;
        if (s === '♡') this.add(heart(scene, at + aw / 2, cy, size * 0.82));
        else if (a.term && tips) this.add(this.termOf(s, at, cy, aw, size, a.term, o));
        else {
          // 同じ色の続きは、1つの文字にまとめる
          for (let next = line.atoms[n + 1]; next && next.s !== '♡' && !(next.term && tips) && next.num === a.num; next = line.atoms[++n + 1]) {
            s += next.s;
            aw += next.w;
          }
          this.add(label(scene, at - 2, cy, s, { size, color: a.num ? (o.num ?? NUM_COLOR) : o.color, display: o.display }));
        }
        at += aw;
      }
    });
    this.setSize(w, h);
    scene.add.existing(this);
  }

  private termOf(s: string, x: number, y: number, w: number, size: number, term: string, o: RichOpts): Phaser.GameObjects.Container {
    const { scene } = this;
    const at = scene.add.container(x + w / 2, y, [
      label(scene, 0, 0, s, { size, color: C.info, display: o.display, ox: 0.5 }),
      scene.add.rectangle(0, size * 0.58, w, 3, C.info, 0.5),
    ]);
    at.setSize(w, Math.max(64, size * 1.3)).setInteractive();
    bindTip(scene, at, aboutOf(term), true);
    return at;
  }
}

/** tr() の文を描く。数字を強調し、用語に説明を付け、♡を図形にする */
export const rich = (scene: Phaser.Scene, x: number, y: number, text: string, o: RichOpts = {}): Rich => new Rich(scene, x, y, text, o);
