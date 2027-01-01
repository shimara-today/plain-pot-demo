// 型だけを読む。色と大きさを、テストと tools からも使うため
import type Phaser from 'phaser';

export const W = 1920;
export const H = 1080;
export const PAD = 40;

/** 素材の絵と共通の18色。ほかの色は使わない */
export const PALETTE = [
  0x0b1620, 0x2b2f45, 0x4d5266, 0x8b929c, 0xc9d0c4, 0xf8f1dc, 0x7a3440, 0xd8504a, 0xff8a70,
  0x8f6244, 0xdba062, 0xf2c23a, 0x2f6f70, 0x55b59a, 0x5b4a99, 0x9ec9f5, 0xa88ae0, 0x9aad4a,
] as const;

/** 色の役割。1つの色に2つの意味を持たせない */
export const C = {
  bg: 0x0b1620,
  /** 板の上に置く、一番暗い面 */
  deep: 0x0b1620,
  panel: 0x2b2f45,
  /** 板の上の、押せる物 */
  panel2: 0x4d5266,
  line: 0x4d5266,
  ink: 0xf8f1dc,
  mut: 0xc9d0c4,
  /** 空き枠などの、弱い文字と、敵の体力の帯 */
  dim: 0x8b929c,
  /** 明るい面の上の文字 */
  dark: 0x0b1620,
  /** 主ボタン、素材、耐久、★、変わる数字 */
  gold: 0xf2c23a,
  /** 受ける、減る、危険。面だけに使い、文字は hot にする */
  danger: 0xd8504a,
  hot: 0xff8a70,
  block: 0x9ec9f5,
  /** 増える、回復、体力 */
  ok: 0x9aad4a,
  /** 説明のある言葉と、キーボードの選択位置 */
  info: 0x55b59a,
  /** 合成 */
  change: 0xa88ae0,
} as const satisfies Record<string, (typeof PALETTE)[number]>;

/** 文字の大きさの段。40未満は使わない（スマホの横画面では約0.36倍になる） */
export const SIZE = {
  /** 説明、補助 */
  note: 40,
  /** 名前、数、ボタン */
  body: 48,
  /** 画面の中で大事な物、主なボタン */
  lead: 60,
  /** 画面の見出し */
  head: 76,
  /** 勝敗、ダメージ */
  top: 96,
  logo: 160,
} as const;

export const css = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

export const FONT = { display: 'Dela Gothic One', body: 'Zen Kaku Gothic New' } as const;

/** 今の言語の字を入れたフォント（lang.ts が読む）。英数字とアクセント付きの字は、どの言語でも latin にある */
let local = 'ja';
export const setLocalFont = (lang: string): void => void (local = lang);
/** 言語の名前と、繁体の記号だけを入れたフォント。言語を選ぶ画面で、ほかの言語の字も出す */
export const NAMES = ['names_cjk', 'names_ko'] as const;
/** 英数字のフォントを先に探し、なければ今の言語のフォントを使う */
export const family = (name: string): string => `${[`${name} latin`, `${name} ${local}`, ...NAMES].map((x) => `"${x}"`).join()}, sans-serif`;

export interface LabelOpts {
  size?: number;
  color?: number;
  display?: boolean;
  /** 横の基準。0 左、0.5 中央、1 右 */
  ox?: number;
  oy?: number;
  wrap?: number;
  align?: 'left' | 'center' | 'right';
  /** この幅を超えたら、縮めて収める */
  fit?: number;
  /** 暗い縁の太さ。背景や絵の上に置く文字に使う */
  edge?: number;
}

export function label(scene: Phaser.Scene, x: number, y: number, text: string, o: LabelOpts = {}): Phaser.GameObjects.Text {
  const at = scene.add
    .text(Math.round(x), Math.round(y), text, {
      fontFamily: family(o.display ? FONT.display : FONT.body),
      fontStyle: o.display ? 'normal' : 'bold',
      fontSize: o.size ?? SIZE.note,
      color: css(o.color ?? C.ink),
      align: o.align ?? 'left',
      padding: { x: 2, y: 6 },
      ...(o.edge ? { stroke: css(C.deep), strokeThickness: o.edge } : {}),
      ...(o.wrap ? { wordWrap: { width: o.wrap, useAdvancedWrap: true } } : {}),
    })
    .setOrigin(o.ox ?? 0, o.oy ?? 0.5);
  return o.fit ? at.setScale(Math.min(1, o.fit / at.width)) : at;
}

/** 角の欠け1段の大きさ */
const STEP = 9;

/** 角を2段に欠いた板。板もボタンも、すべてこれで描く。小さい物は1段だけ欠く */
export function box(scene: Phaser.Scene, x: number, y: number, w: number, h: number, color?: number): Phaser.GameObjects.Polygon {
  const a = STEP;
  // 左上の角。上の辺から左の辺へ
  const corner = Math.min(w, h) < 80 ? [[a, 0], [a, a], [0, a]] : [[2 * a, 0], [2 * a, a], [a, a], [a, 2 * a], [0, 2 * a]];
  const back = [...corner].reverse();
  const points = [
    ...corner,
    ...back.map(([px, py]) => [px, h - py!]),
    ...corner.map(([px, py]) => [w - px!, h - py!]),
    ...back.map(([px, py]) => [w - px!, py]),
  ].flat() as number[];
  return scene.add.polygon(x, y, points, color);
}
