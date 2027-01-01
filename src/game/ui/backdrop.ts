import Phaser from 'phaser';
import type { ArtKey } from '../../assets/manifest.ts';
import { C } from '../theme.ts';
import { arrange, isFree, type Prop, type Rect } from './spots.ts';

/** 背景の絵の1マス */
const CELL = 20;
/** forest.png の、地面が始まる高さ */
const GROUND = 41 * CELL;

export type Backdrop = 'forest' | 'field' | 'camp' | 'wall';

type Part = `bg_${string}` & ArtKey;
interface Piece extends Prop {
  key: Part;
}

const SIZES = { bg_moon: [9, 9], bg_tree_near: [31, 39], bg_tree_far: [19, 25], bg_tree_small: [9, 12], bg_tent: [23, 17], bg_campfire: [11, 9], bg_cauldron: [17, 11] } as const satisfies Partial<Record<Part, readonly [number, number]>>;

/** 部品の下の中央を、置く所で表す。y は絵の下の端 */
function piece(key: keyof typeof SIZES, ...feet: [x: number, y: number][]): Piece {
  const [w, h] = SIZES[key].map((n) => n * CELL) as [number, number];
  return { key, w, h, tree: key.startsWith('bg_tree'), solo: key === 'bg_moon', spots: feet.map(([x, y]) => [x - w / 2, y - h]) };
}

const moon = (...feet: [number, number][]) => piece('bg_moon', ...feet);
const TREES = [piece('bg_tree_far', [420, 840], [300, 840]), piece('bg_tree_far', [1520, 840], [1640, 840]), piece('bg_tree_near', [130, 1020], [20, 1020]), piece('bg_tree_near', [1800, 1020], [1900, 1020])];

/** 地の絵、地面の高さ、置く部品。部品は奥から順に並べる */
const SCENES: Record<Backdrop, { base: Part; ground: number; pieces: Piece[] }> = {
  forest: { base: 'bg_forest', ground: GROUND, pieces: [moon([1530, 280], [390, 280], [1740, 420]), ...TREES] },
  // 戦闘。下は手持ちで隠れるので、地面を上げる
  field: {
    base: 'bg_forest',
    ground: 450,
    pieces: [moon([1320, 350], [130, 350]), ...[70, 190, 320, 410, 1040, 1130].map((x, i) => piece('bg_tree_small', [x, 480 + (i % 2) * 20]))],
  },
  camp: { base: 'bg_forest', ground: GROUND, pieces: [moon([1530, 280], [390, 280], [1740, 420]), ...TREES, piece('bg_tent', [250, 1050]), piece('bg_campfire', [1700, 1040], [220, 1060])] },
  wall: { base: 'bg_wall', ground: GROUND, pieces: [piece('bg_cauldron', [220, 1090], [1700, 1090])] },
};

/** 空の星。マスの番号 */
const STARS = [[2, 1], [40, 1], [54, 1], [62, 1], [77, 1], [26, 3], [75, 4], [34, 7], [44, 7], [67, 7], [70, 8], [87, 6], [8, 9], [58, 10], [49, 13], [15, 15], [56, 16], [83, 12], [17, 19], [84, 18], [5, 22], [91, 21]] as const;
const DOT: Rect = { x: 0, y: 0, w: CELL, h: CELL };

/** 目に見える物の場所。入れ物の中まで見て、隠れた物は数えない */
function seen(list: readonly Phaser.GameObjects.GameObject[], out: Rect[] = []): Rect[] {
  for (const o of list as readonly (Phaser.GameObjects.GameObject & { visible: boolean; alpha: number; getBounds?: () => Phaser.Geom.Rectangle })[]) {
    if (!o.visible || !o.alpha) continue;
    if (o instanceof Phaser.GameObjects.Container) seen(o.list, out);
    else if (o.getBounds && !(o instanceof Phaser.GameObjects.Zone)) {
      const b = o.getBounds();
      if (b.width && b.height) out.push({ x: b.x, y: b.y, w: b.width, h: b.height });
    }
  }
  return out;
}

/** 描き終わった画面の一番下に、背景を敷く。画面に入ってから出るまで、1つを使い続ける */
export class BackdropView {
  private spots?: (number | null)[];
  private readonly lost = new Set<number>();
  private readonly kind: Backdrop;

  constructor(kind: Backdrop) {
    this.kind = kind;
  }

  /** content は、背景より前に描いた物 */
  lay(scene: Phaser.Scene, content: readonly Phaser.GameObjects.GameObject[]): void {
    const { base, ground, pieces } = SCENES[this.kind];
    if (!scene.textures.exists(base)) return;
    const rects = seen(content);
    const made: Phaser.GameObjects.GameObject[] = [scene.add.image(0, ground - GROUND, base).setOrigin(0).setScale(CELL)];
    STARS.forEach(([cx, cy], i) => {
      const at = { ...DOT, x: cx * CELL, y: cy * CELL };
      if (this.kind === 'wall' || at.y > ground - 120 || this.lost.has(i)) return;
      if (isFree([at], rects)) made.push(scene.add.rectangle(at.x, at.y, CELL, CELL, C.dim, 0.5).setOrigin(0));
      else this.lost.add(i);
    });
    this.spots = arrange(pieces, rects, this.spots);
    pieces.forEach((p, i) => {
      const at = this.spots![i];
      if (at == null || !scene.textures.exists(p.key)) return;
      const [x, y] = p.spots[at]!;
      made.push(scene.add.image(x, y, p.key).setOrigin(0).setScale(CELL).setName(p.key));
    });
    for (const o of made.reverse()) scene.children.sendToBack(o);
    // 自動検査が、重なりを調べるのに使う
    scene.game.canvas.dataset.backdrop = pieces.filter((_, i) => this.spots![i] != null).map((p) => p.key).join();
  }
}
