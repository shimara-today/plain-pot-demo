import Phaser from 'phaser';
import { C, box } from '../theme.ts';

export interface TileOpts {
  /** キーボードの選択位置を、描き直した後も保つための名前 */
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color?: number;
  /** 選択中などを示す枠 */
  ring?: number;
  onTap?: (() => void) | null;
}

/** 押せる四角。ボタン、装備、敵、素材はすべてこれで作る。x と y は中心 */
export class Tile extends Phaser.GameObjects.Container {
  readonly id: string;
  readonly onTap: (() => void) | null;
  private readonly focusRing: Phaser.GameObjects.Rectangle;

  constructor(scene: Phaser.Scene, o: TileOpts) {
    super(scene, o.x, o.y);
    this.id = o.id;
    this.onTap = o.onTap ?? null;
    const bg = box(scene, 0, 0, o.w, o.h, o.color ?? C.panel2);
    if (o.ring !== undefined) bg.setStrokeStyle(8, o.ring);
    this.focusRing = scene.add.rectangle(0, 0, o.w + 20, o.h + 20).setRounded(30).setStrokeStyle(6, C.block).setVisible(false);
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
        if (down) this.onTap!();
        down = false;
      });
  }

  setFocus(on: boolean): void {
    this.focusRing.setVisible(on);
  }
}
