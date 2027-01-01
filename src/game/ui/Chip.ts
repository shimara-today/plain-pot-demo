import Phaser from 'phaser';
import { t } from '../../i18n/index.ts';
import { C, box, label, SIZE } from '../theme.ts';
import { bindTip } from './tip.ts';

export type Keyword = 'block' | 'weak' | 'thorns';

/** 印の形。左上を 0,0 とした点の並び */
const SHAPE: Record<Keyword, [points: number[], color: number]> = {
  block: [[0, 5, 20, 0, 40, 5, 40, 25, 20, 46, 0, 25], C.block],
  weak: [[12, 0, 28, 0, 28, 22, 40, 22, 20, 46, 0, 22, 12, 22], C.hot],
  thorns: [[20, 0, 26, 15, 40, 9, 32, 23, 46, 29, 29, 30, 33, 46, 20, 34, 7, 46, 11, 30, -6, 29, 8, 23, 0, 9, 14, 15], C.ok],
};

/** 守り、気弱、トゲの印と数。0なら隠す。乗せるかタッチすると説明が出る */
export class Chip extends Phaser.GameObjects.Container {
  private readonly value: Phaser.GameObjects.Text;
  private readonly kind: Keyword;

  /** small は、敵の横に置く小さい物 */
  constructor(scene: Phaser.Scene, x: number, y: number, kind: Keyword, small = false) {
    super(scene, x, y);
    this.kind = kind;
    const [points, color] = SHAPE[kind];
    const w = small ? 130 : 180;
    this.value = label(scene, small ? -14 : -8, -2, '', { size: small ? SIZE.note : SIZE.body, color });
    this.add([box(scene, 0, 0, w, 68, C.deep), scene.add.polygon(small ? -38 : -46, 0, points, color), this.value]);
    // 見た目より縦に大きくして、指でも押せるようにする
    this.setSize(w + 10, 90).setInteractive();
    scene.add.existing(this);
    bindTip(scene, this, [t(kind), t(`${kind}.about`)], true);
    this.show(0);
  }

  show(n: number): void {
    this.value.setText(this.kind === 'weak' ? `-${n}` : `${n}`);
    this.setVisible(n > 0);
  }
}
