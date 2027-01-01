import Phaser from 'phaser';
import { isExtra } from '../../core/data/extra.ts';
import type { GearId } from '../../core/data/gear.ts';
import { relicValue, type RelicId, type Series } from '../../core/data/relics.ts';
import type { StyleId } from '../../core/data/styles.ts';
import type { GearNumbers, Tune } from '../../core/data/tune.ts';
import { lvOf, statsOf } from '../../core/style.ts';
import { MAT_IDS, PLUS_KEYS, type Gear, type MatId, type Mats } from '../../core/types.ts';
import { t } from '../../i18n/index.ts';
import { C, box, label } from '../theme.ts';
import { art } from './art.ts';
import { Tile, type TileOpts } from './Tile.ts';
import { bindTip } from './tip.ts';

export function button(scene: Phaser.Scene, o: TileOpts & { text: string; primary?: boolean; size?: number }): Tile {
  const on = !!o.onTap;
  const tile = new Tile(scene, { ...o, color: o.primary && on ? C.hot : (o.color ?? C.panel2) });
  tile.add(
    label(scene, 0, 0, o.text, { ox: 0.5, size: o.size ?? 44, color: o.primary && on ? C.dark : C.ink, align: 'center', wrap: o.w - 24 }),
  );
  return tile.setAlpha(on ? 1 : 0.5);
}

export class HpBar extends Phaser.GameObjects.Container {
  private readonly fill: Phaser.GameObjects.Rectangle;
  private readonly full: number;

  constructor(scene: Phaser.Scene, x: number, y: number, w: number, hp: number, max: number, color: number) {
    super(scene, x, y);
    this.full = w;
    this.fill = scene.add.rectangle(0, 0, w, 24, color).setOrigin(0, 0.5);
    this.add([scene.add.rectangle(0, 0, w, 24, C.deep).setOrigin(0, 0.5), this.fill]);
    this.set(hp, max);
    scene.add.existing(this);
  }

  set(hp: number, max: number): void {
    this.fill.setSize(Math.max(0.01, (this.full * hp) / max), 24).setVisible(hp > 0);
  }
}

export const effectLines = (n: GearNumbers): string[] => PLUS_KEYS.filter((k) => n[k]).map((k) => t(`eff.${k}`, { n: n[k] }));
/** 効果を短い言葉で */
export const shortWords = (n: GearNumbers): string[] => PLUS_KEYS.filter((k) => n[k]).map((k) => t(`short.${k}`, { n: n[k] }));

/** 横に並べる */
export const joinItems = (list: readonly string[]): string => list.reduce((a, b) => (a ? t('join.items', { a, b }) : b), '');

/** 効果と耐久を並べた説明。効果が3つ以上ある物は、耐久を次の行にする */
export function gearAbout(n: GearNumbers, durability: string): string {
  const lines = effectLines(n);
  return lines.length > 2 ? `${joinItems(lines)}\n${durability}` : joinItems([...lines, durability]);
}

/** 上質な素材と混ぜ鍛錬で付いた補正。なければ空 */
export function plusLine(plus: Gear['plus']): string {
  const list = PLUS_KEYS.filter((k) => plus?.[k]).map((k) => t(`plus.${k}`, { n: plus![k]! }));
  return list.length ? t('plusLine', { list: joinItems(list) }) : '';
}

/** 段と補正の説明。まだ何もなければ null。gear が null なら素手 */
export function lvTip(tune: Tune, stew: number, k: GearId, gear: Gear | null): [string, string] | null {
  const lv = gear ? gear.lv : lvOf(stew, null);
  const plus = plusLine(gear?.plus);
  if (!lv && !plus) return null;
  const about = lv ? t(isExtra(stew) ? 'lvNow' : 'lvAbout', { n: lv, p: lv * tune.extra.lvRate }) : '';
  return [t('lvName', { name: t(`gear.${k}`), n: lv + 1 }), [about, plus].filter(Boolean).join('\n')];
}

/** 煮物の効果。n は重ねた数。extra は追い煮 */
export function relicAbout(id: RelicId, n = 1, extra = false): string {
  const v = relicValue(id, n);
  if (id === 'core3' && n > 1) return t('relic.core3.stack', { n: v });
  if (id === 'mix1' && extra) return t('relic.mix1.extra', { n: v });
  return t(`relic.${id}.about`, { n: v });
}

export function styleAbout(style: StyleId, { style: s }: Tune): string {
  switch (style) {
    case 'guard':
      return t('style.guard.about', { block: s.guardBlock, thorns: s.guardThorns });
    case 'blood':
      return t('style.blood.about', { heal: s.bloodHeal, down: s.bloodHpDown });
    case 'staff':
      return t('style.staff.about', { n: s.staffAll });
    case 'smith':
      return t('style.smith.about', { n: s.smithBonus });
    case 'fist':
      return t('style.fist.about', { n: s.fistAtk, slots: s.fistSlots });
    case 'last':
      return t('style.last.about', { n: s.lastMult });
  }
}

/** 流儀の小さな印。乗せるかタッチすると説明が出る */
export function styleBadge(scene: Phaser.Scene, x: number, y: number, style: StyleId | null, tune: Tune): void {
  if (!style) return;
  const badge = scene.add.container(x, y, [art(scene, 0, 0, `style_${style}`, 68)]);
  badge.setSize(72, 90).setInteractive();
  bindTip(scene, badge, [t(`style.${style}`), styleAbout(style, tune)], true);
}

function pips(scene: Phaser.Scene, y: number, g: Gear, w: number): Phaser.GameObjects.GameObject[] {
  if (g.max > 6) return [label(scene, 0, y, `${g.d}/${g.max}`, { ox: 0.5, color: C.hot })];
  const step = Math.min(34, w / g.max);
  return Array.from({ length: g.max }, (_, i) => {
    const c = scene.add.circle((i - (g.max - 1) / 2) * step, y, 11, C.hot);
    return i < g.d ? c : c.setFillStyle(C.deep).setStrokeStyle(3, C.mut);
  });
}

export const CARD_W = 248;
export const CARD_H = 330;
/** 下段に7枚並べたときの、i枚目の中心 */
export const cardX = (i: number): number => PAD_LEFT + CARD_W / 2 + i * (CARD_W + 16);
const PAD_LEFT = (1920 - (CARD_W * 7 + 16 * 6)) / 2;
export const CARD_Y = 1080 - 24 - CARD_H / 2;

/** 素材の絵。上質な物は色が違う */
export const matArt = (scene: Phaser.Scene, x: number, y: number, k: MatId, size: number, fine = false) =>
  art(scene, x, y, fine ? `fine_${k}` : `mat_${k}`, size);

/** 装備の札。g が null で k もなければ、空き枠 */
export function gearCard(
  scene: Phaser.Scene,
  o: { tune: Tune; style: StyleId | null; stew: number; id: string; i: number; g: Gear | null; k?: GearId; hint?: string; tag?: string; ring?: number; dim?: boolean; onTap?: (() => void) | null },
): Tile {
  const k = o.g?.k ?? o.k;
  const broken = !!o.g && o.g.d <= 0;
  const tile = new Tile(scene, {
    id: o.id,
    x: cardX(o.i),
    y: CARD_Y,
    w: CARD_W,
    h: CARD_H,
    color: broken || !k ? C.deep : C.panel2,
    ring: o.ring,
    onTap: o.onTap,
  });
  if (!k) {
    tile.add(label(scene, 0, 0, t('emptySlot'), { ox: 0.5, color: C.line }));
    return tile;
  }
  const n = statsOf(o.tune, o.style, o.stew, o.g);
  const words = shortWords(n);
  // 効果が3つ以上ある装備は、短い言葉を2つずつ並べる
  const lines = broken
    ? [t('broken')]
    : words.length > 2
      ? words.reduce<string[]>((rows, w, i) => (i % 2 ? [...rows.slice(0, -1), `${rows.at(-1)} ${w}`] : [...rows, w]), [])
      : effectLines(n);
  const tall = lines.length > 2;
  tile.add([
    art(scene, 0, tall ? -108 : -96, `gear_${k}`, tall ? 84 : 104),
    label(scene, 0, tall ? -40 : -14, t(`gear.${k}`), { ox: 0.5, size: 42 }),
    label(scene, 0, tall ? 54 : lines.length > 1 ? 58 : 44, lines.join('\n'), { ox: 0.5, color: C.mut, align: 'center' }).setLineSpacing(-8),
  ]);
  const lv = o.g ? o.g.lv : lvOf(o.stew, null);
  if (lv) tile.add(label(scene, CARD_W / 2 - 14, -CARD_H / 2 + 34, t('lvShort', { n: lv + 1 }), { ox: 1, color: C.ok }));
  const tip = lvTip(o.tune, o.stew, k, o.g);
  const word = n.thorns ? 'thorns' : n.block ? 'block' : null;
  if (tip) {
    if (!o.onTap) tile.setInteractive();
    bindTip(scene, tile, tip);
  } else if (!broken && word && o.onTap) bindTip(scene, tile, [t(word), t(`${word}.about`)]);
  if (o.g) tile.add(pips(scene, 136, o.g, CARD_W - 40));
  if (o.hint) tile.add(label(scene, -CARD_W / 2 + 16, -CARD_H / 2 + 34, o.hint, { color: C.mut }));
  if (o.tag) tile.add([box(scene, 0, -96, CARD_W - 24, 62, C.deep, 14), label(scene, 0, -96, o.tag, { ox: 0.5, color: o.ring })]);
  return tile.setAlpha(o.dim ? 0.45 : 1);
}

/** 素材と数を横に並べる。上質な素材を持っていれば、数の後ろに足して示す。x は左端。maxW を超えたら縮める */
export function matRow(scene: Phaser.Scene, x: number, y: number, mats: Mats, size = 60, fine?: Mats, maxW = Infinity): Phaser.GameObjects.Container {
  const row = scene.add.container(x, y);
  const extra = !!fine && MAT_IDS.some((k) => fine[k]);
  let left = 0;
  MAT_IDS.forEach((k) => {
    const count = label(scene, left + size + 12, 0, `${mats[k]}`, { size: 44 });
    row.add([art(scene, left + size / 2, 0, `mat_${k}`, size), count]);
    if (extra && fine[k]) row.add(label(scene, count.x + count.width, 0, `+${fine[k]}`, { size: 44, color: C.fine }));
    left += extra ? size + 36 + count.width + (fine[k] ? 46 : 0) : size + 74;
  });
  return row.setScale(Math.min(1, maxW / left));
}

const TOKEN_GAP = 10;
/** matTokens で並べた時の幅 */
export const tokensWidth = (count: number, size: number): number => count * (size + TOKEN_GAP) - TOKEN_GAP;

export function matTokens(scene: Phaser.Scene, x: number, y: number, list: readonly MatId[], size = 60): Phaser.GameObjects.Container {
  return scene.add.container(x, y, list.map((k, i) => matArt(scene, size / 2 + i * (size + TOKEN_GAP), 0, k, size)));
}

/** 「牙系」と星の数。星はフォントにないので図形で描く。x は左端 */
export function relicKind(scene: Phaser.Scene, x: number, y: number, series: Series, rank: number, color: number): Phaser.GameObjects.Container {
  const name = label(scene, 0, 0, t('relicKind', { series: t(`series.${series}`) }), { color });
  const stars = Array.from({ length: rank }, (_, i) => scene.add.star(name.width + 32 + i * 42, 0, 5, 9, 20, color));
  return scene.add.container(x, y, [name, ...stars]);
}

export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, color: number = C.panel): Phaser.GameObjects.Rectangle {
  return box(scene, x + w / 2, y + h / 2, w, h, color, 28);
}
