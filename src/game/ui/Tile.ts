import Phaser from 'phaser';
import { audio } from '../audio.ts';
import { C, box } from '../theme.ts';

export interface TileOpts {
  /** キーボードの選択位置を、描き直した後も保つための名前 */
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color?: number;
  /** 板を描かない。背景の上に直接置く物に使う */
  bare?: boolean;
  /** 選択中などを示す枠 */
  ring?: number;
  onTap?: (() => void) | null;
}

/** 押せる四角。ボタン、装備、敵、素材はすべてこれで作る。x と y は中心 */
export class Tile extends Phaser.GameObjects.Container {
  readonly id: string;
  readonly onTap: (() => void) | null;
  private readonly focusRing: Phaser.GameObjects.Polygon;

  constructor(scene: Phaser.Scene, o: TileOpts) {
    super(scene, o.x, o.y);
    this.id = o.id;
    this.onTap = o.onTap ?? null;
    const bg = box(scene, 0, 0, o.w, o.h, o.color ?? C.panel2).setVisible(!o.bare);
    // 暗い面は背景と同じ色なので、線で囲んで場所を示す
    if (o.color === C.deep) bg.setStrokeStyle(4, C.line);
    if (o.ring !== undefined) bg.setStrokeStyle(8, o.ring);
    this.focusRing = box(scene, 0, 0, o.w + 20, o.h + 20).setStrokeStyle(6, C.info).setVisible(false);
    this.add([bg, this.focusRing]);
    this.setSize(o.w, o.h);
    scene.add.existing(this);
    if (!this.onTap) return;

    let down = false;
    const E = Phaser.Input.Events;
    this.setInteractive({ useHandCursor: true })
      .on(E.GAMEOBJECT_POINTER_DOWN, () => {
        down = true;
        this.setScale(0.96);
      })
      .on(E.GAMEOBJECT_POINTER_OUT, () => {
        down = false;
        this.setScale(1);
      })
      .on(E.GAMEOBJECT_POINTER_UP, () => {
        this.setScale(1);
        if (down) this.press();
        down = false;
      });
  }

  /** 押した音を鳴らして、決めた動作をする */
  press(): void {
    audio.play('sfx_tap', 0.5);
    this.onTap?.();
  }

  setFocus(on: boolean): void {
    this.focusRing.setVisible(on);
  }
}
