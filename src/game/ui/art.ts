import Phaser from 'phaser';
import { PLACEHOLDER, type ArtKey } from '../../assets/manifest.ts';
import { C, FONT, css, family } from '../theme.ts';

type Drawable = Phaser.GameObjects.Container | Phaser.GameObjects.Image;

/** 絵を size 四方に収めて描く。絵がまだなければ、色付きの丸と文字 */
export function art(scene: Phaser.Scene, x: number, y: number, key: Exclude<ArtKey, `bg_${string}`>, size: number): Drawable {
  if (scene.textures.exists(key)) {
    const img = scene.add.image(x, y, key);
    return img.setScale(size / Math.max(img.width, img.height));
  }
  const [glyph, color] = PLACEHOLDER[key];
  const text = scene.add
    .text(0, 0, glyph, { fontFamily: family(FONT.display), fontSize: Math.round(size * 0.52), color: css(C.dark), padding: { x: 4, y: 8 } })
    .setOrigin(0.5);
  return scene.add.container(x, y, [scene.add.circle(0, 0, size / 2, color), text]);
}
