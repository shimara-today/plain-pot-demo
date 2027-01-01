import Phaser from 'phaser';

export const W = 1920;
export const H = 1080;
export const PAD = 40;

export const C = {
  bg: 0x14302e,
  deep: 0x0e2322,
  panel: 0x1e4340,
  panel2: 0x2b5a55,
  line: 0x3b6c66,
  ink: 0xf6f0e1,
  mut: 0xb3cbc4,
  hot: 0xff8258,
  dark: 0x2a0f07,
  danger: 0x7a2b1b,
  block: 0x9ad0ff,
  ok: 0xa8e6a1,
  /** 変わり種 */
  fine: 0xffd75e,
  /** ♡ */
  heart: 0xff8fa3,
} as const;

export const css = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

export const FONT = { display: 'Dela Gothic One', body: 'Zen Kaku Gothic New' } as const;

/** 英数字のフォントを先に探し、なければ日本語のフォントを使う */
export const family = (name: string): string => `"${name} latin", "${name} japanese", sans-serif`;

export interface LabelOpts {
  size?: number;
  color?: number;
  display?: boolean;
  /** 横の基準。0 左、0.5 中央、1 右 */
  ox?: number;
  oy?: number;
  wrap?: number;
  align?: 'left' | 'center' | 'right';
}

/** スマホ横画面では約0.36倍になるので、文字は40px以上にする */
export function label(scene: Phaser.Scene, x: number, y: number, text: string, o: LabelOpts = {}): Phaser.GameObjects.Text {
  return scene.add
    .text(Math.round(x), Math.round(y), text, {
      fontFamily: family(o.display ? FONT.display : FONT.body),
      fontStyle: o.display ? 'normal' : 'bold',
      fontSize: o.size ?? 40,
      color: css(o.color ?? C.ink),
      align: o.align ?? 'left',
      padding: { x: 2, y: 6 },
      ...(o.wrap ? { wordWrap: { width: o.wrap, useAdvancedWrap: true } } : {}),
    })
    .setOrigin(o.ox ?? 0, o.oy ?? 0.5);
}

export function box(scene: Phaser.Scene, x: number, y: number, w: number, h: number, color: number, radius = 24): Phaser.GameObjects.Rectangle {
  return scene.add.rectangle(x, y, w, h, color).setRounded(Math.min(radius, w / 2, h / 2));
}
