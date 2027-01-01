import Phaser from 'phaser';
import type { ArtKey } from '../../assets/manifest.ts';
import { C, H, W } from '../theme.ts';
import { arrange, CELL, GROUND_ROW, type Prop, type Rect } from './spots.ts';

const GROUND = GROUND_ROW * CELL;

export type Backdrop = 'forest' | 'field' | 'camp' | 'wall';

type Part = `bg_${string}` & ArtKey;
/** 部品と、置く所。下の中央の位置で表し、先の物ほど優先する */
type Piece = [key: Part, ...feet: [x: number, y: number][]];

const FOREST: Piece[] = [
  ['bg_moon', [1530, 280], [390, 280], [1740, 420]],
  ['bg_tree_far', [420, 840], [300, 840]],
  ['bg_tree_far', [1520, 840], [1640, 840]],
  ['bg_tree_near', [130, 1020], [20, 1020]],
  ['bg_tree_near', [1800, 1020], [1900, 1020]],
];

interface Scenery {
  base: Part;
  /** 地面の高さ */
  ground: number;
  /** 空に星を出すか */
  stars?: boolean;
  /** ここから下は、背景を隠す暗い面 */
  floor?: number;
  /** 奥から順に並べる */
  pieces: Piece[];
}
const SCENES: Record<Backdrop, Scenery> = {
  forest: { base: 'bg_forest', ground: GROUND, stars: true, pieces: FOREST },
  // 戦闘。下に自分の体力と手持ちを置くので、地面を上げる
  field: {
    base: 'bg_forest',
    ground: 450,
    stars: true,
    floor: 630,
    pieces: [['bg_moon', [1320, 350], [130, 350]], ...[70, 190, 320, 410, 1040, 1130].map((x, i): Piece => ['bg_tree_small', [x, 480 + (i % 2) * 20]])],
  },
  camp: { base: 'bg_forest', ground: GROUND, stars: true, pieces: [...FOREST, ['bg_tent', [250, 1050]], ['bg_campfire', [1700, 1040], [220, 1060]]] },
  wall: { base: 'bg_wall', ground: GROUND, pieces: [['bg_cauldron', [220, 1090], [1700, 1090]]] },
};

/** 空の星。マスの番号 */
const STARS = [[2, 1], [40, 1], [54, 1], [62, 1], [77, 1], [26, 3], [75, 4], [34, 7], [44, 7], [67, 7], [70, 8], [87, 6], [8, 9], [58, 10], [49, 13], [15, 15], [56, 16], [83, 12], [17, 19], [84, 18], [5, 22], [91, 21]] as const;

/** 星と部品。key がなければ星。大きさは、読み込んだ絵から取る */
function propsOf({ textures }: Phaser.Scene, { ground, stars, pieces }: Scenery): (Prop & { key?: Part })[] {
  const sky = STARS.map(([x, y]) => [x * CELL, y * CELL] as const).filter(([, y]) => stars && y <= ground - 120);
  return [
    ...sky.map((at) => ({ w: CELL, h: CELL, spots: [at] })),
    ...pieces.filter(([key]) => textures.exists(key)).map(([key, ...feet]) => {
      const { width, height } = textures.getFrame(key);
      const [w, h] = [width * CELL, height * CELL];
      return { key, w, h, tree: key.startsWith('bg_tree'), solo: key === 'bg_moon', spots: feet.map(([x, y]) => [x - w / 2, y - h] as const) };
    }),
  ];
}

/** 目に見える物の場所。入れ物の中まで見て、隠れた物は数えない */
function seen(list: readonly Phaser.GameObjects.GameObject[], out: Rect[] = []): Rect[] {
  for (const o of list as readonly (Phaser.GameObjects.GameObject & { visible: boolean; alpha: number; getBounds?: () => Phaser.Geom.Rectangle })[]) {
    if (!o.visible || !o.alpha) continue;
    if (o instanceof Phaser.GameObjects.Container) seen(o.list, out);
    else if (o.getBounds && !(o instanceof Phaser.GameObjects.Zone)) {
      const b = o.getBounds();
      if (b.width && b.height) out.push(b);
    }
  }
  return out;
}

/** 描き終わった画面の一番下に、背景を敷く。画面に入ってから出るまで、1つを使い続ける */
export class BackdropView {
  private spots?: (number | null)[];
  private readonly scenery: Scenery;

  constructor(kind: Backdrop) {
    this.scenery = SCENES[kind];
  }

  lay(scene: Phaser.Scene): void {
    const { base, ground, floor } = this.scenery;
    if (!scene.textures.exists(base)) return;
    const props = propsOf(scene, this.scenery);
    this.spots = arrange(props, seen(scene.children.list), this.spots);
    const made: Phaser.GameObjects.GameObject[] = [scene.add.image(0, ground - GROUND, base).setOrigin(0).setScale(CELL)];
    props.forEach((p, i) => {
      const at = this.spots![i];
      if (at == null) return;
      const [x, y] = p.spots[at]!;
      made.push(p.key ? scene.add.image(x, y, p.key).setOrigin(0).setScale(CELL) : scene.add.rectangle(x, y, CELL, CELL, C.dim, 0.5).setOrigin(0));
    });
    if (floor) made.push(scene.add.rectangle(0, floor, W, H - floor, C.deep).setOrigin(0));
    for (const o of made.reverse()) scene.children.sendToBack(o);
  }
}
