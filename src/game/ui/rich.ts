import Phaser from 'phaser';
import { aboutOf, END, NUM, TERM } from '../../i18n/index.ts';
import { C, FONT, family, label, type LabelOpts } from '../theme.ts';
import { bindTip } from './tip.ts';

/** 変わる数字の色 */
const NUM_COLOR = C.gold;
/** 行の頭に来ない文字 */
const TAIL = /^[、。）」！？ー]/;

/** 項目の間の空き（join.items） */
const GAP = '　';

/** 折り返しの途中で切れない、ひとまとまり */
interface Atom {
  s: string;
  w: number;
  color?: number;
  term?: string;
}

export interface RichOpts extends LabelOpts {
  /** 変わる数字の色。塗りの濃いボタンでは、文字と同じ色にする */
  num?: number;
  /** 用語に色を付けて、説明を出す。押せる札やボタンの中では false にする */
  tips?: boolean;
  /** 行の間隔。文字の大きさの何倍か */
  gap?: number;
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

function atomsOf(text: string, font: string, size: number, num: number, tips: boolean): Atom[] {
  const out: Atom[] = [];
  const put = (s: string, more: Partial<Atom> = {}) => out.push({ s, w: s === '♡' ? size * 0.95 : widthOf(s, font), ...more });
  const marked = new RegExp(`${NUM}([^${END}]*)${END}|${TERM}([\\w.]+):([^${END}]*)${END}|[A-Za-z0-9+\\-×/.]+|[^]`, 'gu');
  for (const [all, n, term, word] of text.matchAll(marked)) {
    if (n !== undefined) put(n, { color: num });
    else if (term) put(word!, tips ? { term, color: C.info } : {});
    else put(all);
  }
  return out;
}

/** 折り返した行に分ける */
function linesOf(text: string, o: RichOpts): { atoms: Atom[]; w: number }[] {
  const size = o.size ?? 40;
  const font = `${o.display ? 'normal' : 'bold'} ${size}px ${family(o.display ? FONT.display : FONT.body)}`;
  const wrap = o.wrap ?? Infinity;
  const lines: { atoms: Atom[]; w: number }[] = [];
  for (const row of text.split('\n')) {
    let line = { atoms: [] as Atom[], w: 0 };
    lines.push(line);
    for (const a of atomsOf(row, font, size, o.num ?? NUM_COLOR, o.tips ?? true)) {
      if (line.w + a.w > wrap && line.atoms.length && !TAIL.test(a.s)) {
        // 並べた項目の途中では切らず、項目ごと次の行へ送る
        const at = line.atoms.findLastIndex((x) => x.s === GAP);
        const rest = at > 0 ? line.atoms.slice(at + 1) : [];
        const w = rest.reduce((sum, x) => sum + x.w, 0);
        const move = at > 0 && w + a.w <= wrap;
        if (move) {
          line.w -= w + line.atoms[at]!.w;
          line.atoms.length = at;
        }
        lines.push((line = move ? { atoms: rest, w } : { atoms: [], w: 0 }));
        if (a.s === GAP && !line.atoms.length) continue;
      }
      line.atoms.push(a);
      line.w += a.w;
    }
  }
  return lines;
}

/** 描かずに、行の数だけを調べる */
export const lineCount = (text: string, o: RichOpts = {}): number => linesOf(text, o).length;

/** 高さと幅が分かる、印付きの文 */
export class Rich extends Phaser.GameObjects.Container {
  constructor(scene: Phaser.Scene, x: number, y: number, text: string, o: RichOpts = {}) {
    super(scene, x, y);
    const size = o.size ?? 40;
    const lines = linesOf(text, o);
    const high = size * (o.gap ?? 1.2);
    const w = Math.max(...lines.map((l) => l.w));
    const h = high * lines.length;
    const left = -w * (o.ox ?? 0);
    const top = -h * (o.oy ?? 0.5);
    const inner = o.align === 'center' || (!o.align && o.ox === 0.5) ? 0.5 : o.align === 'right' || o.ox === 1 ? 1 : 0;
    lines.forEach((line, i) => {
      let at = left + (w - line.w) * inner;
      const cy = top + high * (i + 0.5);
      for (let n = 0; n < line.atoms.length; n++) {
        const a = line.atoms[n]!;
        let { s, w: aw } = a;
        if (s === '♡') this.add(heart(scene, at + aw / 2, cy, size * 0.82));
        else if (a.term) this.add(this.termOf(s, at, cy, aw, size, a.term, o));
        else {
          // 同じ色の続きは、1つの文字にまとめる
          for (let next = line.atoms[n + 1]; next && next.s !== '♡' && !next.term && next.color === a.color; next = line.atoms[++n + 1]) {
            s += next.s;
            aw += next.w;
          }
          this.add(label(scene, at - 2, cy, s, { size, color: a.color ?? o.color, display: o.display }));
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
