import Phaser from 'phaser';
import { C, W, box, label, SIZE } from '../theme.ts';
import { rich } from './rich.ts';

const E = Phaser.Input.Events;
const shown = new WeakMap<Phaser.Scene, Phaser.GameObjects.Container>();

function hide(scene: Phaser.Scene): void {
  shown.get(scene)?.destroy();
  shown.delete(scene);
}

function show(scene: Phaser.Scene, target: Phaser.GameObjects.Container, [name, text]: readonly [string, string]): void {
  hide(scene);
  const { tx, ty } = target.getWorldTransformMatrix();
  const w = 760;
  // 文の行数に合わせて、高さを決める
  const body = rich(scene, -w / 2 + 32, 0, text, { wrap: w - 60, oy: 0, tips: false });
  const h = Math.max(190, body.height + 116);
  body.setY(-h / 2 + 88);
  const x = Phaser.Math.Clamp(tx, w / 2 + 20, W - w / 2 - 20);
  // 画面の上の方にある物は、下に出す
  const up = ty > 420;
  const y = ty + (up ? -1 : 1) * (target.height / 2 + h / 2 + 24);
  const tip = scene.add.container(x, y, [
    box(scene, 0, 0, w, h, C.deep).setStrokeStyle(5, C.info),
    label(scene, -w / 2 + 32, -h / 2 + 46, name, { color: C.info, size: SIZE.body }),
    body,
  ]);
  shown.set(scene, tip.setDepth(40));
}

/**
 * 言葉の説明を付ける。マウスは乗せている間だけ出す。
 * touch なら、タッチで出し、次にどこかを押すまで残す。
 */
export function bindTip(scene: Phaser.Scene, target: Phaser.GameObjects.Container, text: readonly [string, string], touch = false): void {
  target
    .on(E.GAMEOBJECT_POINTER_OVER, (p: Phaser.Input.Pointer) => {
      if (!p.wasTouch) show(scene, target, text);
    })
    .on(E.GAMEOBJECT_POINTER_OUT, (p: Phaser.Input.Pointer) => {
      if (!p.wasTouch) hide(scene);
    })
    .on(E.GAMEOBJECT_POINTER_DOWN, (p: Phaser.Input.Pointer) => {
      if (!p.wasTouch) return touch ? undefined : hide(scene);
      if (!touch) return;
      show(scene, target, text);
      // 今の1回で消えないよう、次のフレームから待つ
      scene.events.once(Phaser.Scenes.Events.UPDATE, () => scene.input.once(E.POINTER_DOWN, () => hide(scene)));
    });
}
