import Phaser from 'phaser';
import { t } from '../../i18n/index.ts';
import { C, box, label } from '../theme.ts';
import { bindTip } from './tip.ts';

export type Keyword = 'block' | 'weak';

/** 印の形。左上を 0,0 とした点の並び */
const SHAPE: Record<Keyword, [points: number[], color: number]> = {
  block: [[0, 5, 20, 0, 40, 5, 40, 25, 20, 46, 0, 25], C.block],
  weak: [[12, 0, 28, 0, 28, 22, 40, 22, 20, 46, 0, 22, 12, 22], C.hot],
};

/** 守りや攻撃低下の印と数。0なら隠す。乗せるかタッチすると説明が出る */
export class Chip extends Phaser.GameObjects.Container {
  private readonly value: Phaser.GameObjects.Text;
  private readonly kind: Keyword;

  constructor(scene: Phaser.Scene, x: number, y: number, kind: Keyword) {
    super(scene, x, y);
    this.kind = kind;
    const [points, color] = SHAPE[kind];
    this.value = label(scene, -8, -2, '', { size: 46, color });
    this.add([box(scene, 0, 0, 180, 68, C.deep, 20), scene.add.polygon(-46, 0, points, color), this.value]);
    // 見た目より縦に大きくして、指でも押せるようにする
    this.setSize(200, 90).setInteractive();
    scene.add.existing(this);
    bindTip(scene, this, [t(kind), t(`${kind}.about`)], true);
    this.show(0);
  }

  show(n: number): void {
    this.value.setText(this.kind === 'weak' ? `-${n}` : `${n}`);
    this.setVisible(n > 0);
  }
}
