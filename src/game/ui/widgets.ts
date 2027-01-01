import { jarLimit } from '../../core/battle.ts';
import Phaser from 'phaser';
import { isExtra } from '../../core/data/extra.ts';
import { isJar, type GearId } from '../../core/data/gear.ts';
import { relicSlots, relicValue, type RelicId, type Series } from '../../core/data/relics.ts';
import type { TipId } from '../../core/tips.ts';
import type { StyleId } from '../../core/data/styles.ts';
import { DEEP_STEW, type TitleId } from '../../core/data/titles.ts';
import type { GearNumbers, Tune } from '../../core/data/tune.ts';
import { lvOf, statsOf } from '../../core/style.ts';
import { fineCount } from '../../core/cauldron.ts';
import { MAT_IDS, PLUS_KEYS, type FineMats, type Gear, type MatId, type Mats, type Plus, type TraitId } from '../../core/types.ts';
import { t, tr } from '../../i18n/index.ts';
import { C, box, label, SIZE } from '../theme.ts';
import { art } from './art.ts';
import { rich } from './rich.ts';
import { Tile, type TileOpts } from './Tile.ts';
import { bindTip } from './tip.ts';
import { brewAbout, joinItems, joinSlash } from './words.ts';

export { brewAbout, joinItems, joinSlash, matName, stewName } from './words.ts';

export function button(scene: Phaser.Scene, o: TileOpts & { text: string; primary?: boolean; size?: number }): Tile {
  const on = !!o.onTap;
  const tile = new Tile(scene, { ...o, color: o.primary && on ? C.gold : (o.color ?? C.panel2) });
  const color = o.primary && on ? C.dark : C.ink;
  tile.add(rich(scene, 0, 0, o.text, { ox: 0.5, size: o.size ?? SIZE.body, color, num: color, wrap: o.w - 20, tips: false }));
  return tile.setAlpha(on ? 1 : 0.5);
}

export class HpBar extends Phaser.GameObjects.Container {
  private readonly fill: Phaser.GameObjects.Rectangle;
  private readonly red: Phaser.GameObjects.Rectangle;
  /** 減った分。少し残ってから縮む */
  private readonly lost: Phaser.GameObjects.Rectangle;
  private readonly full: number;
  private readonly high: number;

  constructor(scene: Phaser.Scene, x: number, y: number, w: number, hp: number, max: number, color: number, high = 24, loss: number = C.danger) {
    super(scene, x, y);
    this.full = w;
    this.width = w;
    this.high = high;
    const bar = (c: number) => scene.add.rectangle(0, 0, w, high, c).setOrigin(0, 0.5);
    this.red = bar(loss);
    this.fill = bar(color);
    this.lost = bar(C.ink).setVisible(false);
    this.add([bar(C.line), this.lost, this.red, this.fill]);
    this.set(hp, max);
    scene.add.existing(this);
  }

  /** left は、この後に残る体力。減る分は loss の色にする */
  set(hp: number, max: number, left = hp): void {
    const size = (n: number) => Math.max(0.01, (this.full * n) / max);
    const part = (r: Phaser.GameObjects.Rectangle, n: number) => r.setSize(size(n), this.high).setVisible(n > 0);
    part(this.red, hp);
    part(this.fill, Math.min(hp, left));
  }

  /** 演出の中で体力を変える。減った分が、少し遅れて縮む */
  drop(hp: number, max: number): void {
    const was = this.red.visible ? this.red.width : 0;
    this.set(hp, max);
    const now = hp > 0 ? this.red.width : 0;
    if (was <= now) return;
    this.scene.tweens.killTweensOf(this.lost);
    this.lost.setSize(Math.max(was, this.lost.visible ? this.lost.width : 0), this.high).setVisible(true);
    this.scene.tweens.add({ targets: this.lost, width: now, delay: 60, duration: 240, onUpdate: () => this.lost.setSize(this.lost.width, this.high), onComplete: () => this.lost.setVisible(false) });
  }
}

/** 装備の名前。Lvがあれば付ける */
export const gearTitle = (g: Gear): string => (g.lv ? t('lvName', { name: t(`gear.${g.k}`), n: g.lv + 1 }) : t(`gear.${g.k}`));

/** 効果。以下の文は印付きなので、rich() で描く */
export const effectLines = (n: GearNumbers): string[] => PLUS_KEYS.filter((k) => n[k]).map((k) => tr(`eff.${k}`, { n: n[k] }));
/** 効果を短い言葉で */
export const shortWords = (n: GearNumbers): string[] => PLUS_KEYS.filter((k) => n[k]).map((k) => tr(`short.${k}`, { n: n[k] }));

/** 効果と耐久を並べた説明。効果が3つ以上ある物は、耐久を次の行にする */
export function gearAbout(n: GearNumbers, durability: string): string {
  const lines = effectLines(n);
  return lines.length > 2 ? `${joinItems(lines)}\n${durability}` : joinItems([...lines, durability]);
}

/** 変わり種と強化鍛錬で付いた補正。なければ空 */
export function plusLine(plus: Gear['plus']): string {
  const list = PLUS_KEYS.filter((k) => plus?.[k]).map((k) => tr(`plus.${k}`, { n: plus![k]! }));
  return list.length ? tr('plusLine', { list: joinItems(list) }) : '';
}

/** 段と補正の説明。まだ何もなければ null。gear が null なら素手 */
export function lvTip(tune: Tune, stew: number, k: GearId, gear: Gear | null): [string, string] | null {
  const lv = gear ? gear.lv : lvOf(stew, null);
  const plus = plusLine(gear?.plus);
  if (!lv && !plus) return null;
  const about = lv ? tr(isExtra(stew) ? 'lvNow' : 'lvAbout', { n: lv, p: lv * tune.extra.lvRate }) : '';
  return [t('lvName', { name: t(`gear.${k}`), n: lv + 1 }), [about, plus].filter(Boolean).join('\n')];
}

/** 壺の使い方 */
export const jarAbout = (k: 'keepJar' | 'oddJar', tune: Tune): string => `${tr(`jar.${k}`, { size: tune.extra.jarSize, pick: jarLimit(tune, k) })}\n${t('jar.about')}`;

/** 壺の中身を並べた文。壺でないか、空なら空 */
export const insideText = (g: Gear | null): string => joinItems((g?.inside ?? []).map((x) => `${t(`gear.${x.k}`)} ${x.d}/${x.max}`));

/** 付けている煮物の数 */
export const relicsText = (n: number, stew: number): string => t('relicsButton', { n, all: relicSlots(stew) });

/** 煮物の効果。n は重ねた数。extra は無限煮会 */
export function relicAbout(id: RelicId, n = 1, extra = false): string {
  const v = relicValue(id, n);
  if (id === 'core3' && n > 1) return tr('relic.core3.stack', { n: v });
  if (id === 'mix1' && extra) return tr('relic.mix1.extra', { n: v });
  return tr(`relic.${id}.about`, { n: v });
}

export function styleAbout(style: StyleId, { style: s }: Tune): string {
  switch (style) {
    case 'guard':
      return tr('style.guard.about', { block: s.guardBlock, thorns: s.guardThorns });
    case 'blood':
      return tr('style.blood.about', { heal: s.bloodHeal, down: s.bloodHpDown });
    case 'staff':
      return tr('style.staff.about', { n: s.staffAll });
    case 'smith':
      return tr('style.smith.about', { n: s.smithBonus });
    case 'fist':
      return tr('style.fist.about', { n: s.fistAtk, slots: s.fistSlots });
    case 'last':
      return tr('style.last.about', { n: s.lastMult });
  }
}

/** 煮汁を飲んでいる印。乗せるかタッチすると効果が出る */
export function brewBadge(scene: Phaser.Scene, x: number, y: number, brew: Plus | null): void {
  if (!brew) return;
  const badge = scene.add.container(x, y, [art(scene, 0, 0, 'icon_brew', 66)]);
  badge.setSize(72, 90).setInteractive();
  bindTip(scene, badge, [t('brew'), tr('drinkAbout', { list: brewAbout(brew) })], true);
}

/** 右向きの矢印。矢印の字はフォントにない */
export const arrow = (scene: Phaser.Scene, x: number, y: number, color: number = C.mut): Phaser.GameObjects.Polygon => scene.add.polygon(x, y, [0, 0, 18, 14, 0, 28], color);

/** 初期煮物の小さな印。乗せるかタッチすると説明が出る */
export function styleBadge(scene: Phaser.Scene, x: number, y: number, style: StyleId | null, tune: Tune): void {
  if (!style) return;
  const badge = scene.add.container(x, y, [art(scene, 0, 0, `style_${style}`, 68)]);
  badge.setSize(72, 90).setInteractive();
  bindTip(scene, badge, [t(`style.${style}`), styleAbout(style, tune)], true);
}

/** 残りの耐久。輪の目盛りと、中の数。使った分は灰色、残り1なら赤 */
function durabilityRing(scene: Phaser.Scene, x: number, y: number, g: Gear): Phaser.GameObjects.GameObject[] {
  const top = -Math.PI / 2;
  const ring = scene.add.graphics({ x, y });
  ring.lineStyle(8, C.dim).beginPath().arc(0, 0, 32, 0, Math.PI * 2).strokePath();
  if (g.d > 0) ring.lineStyle(8, g.d === 1 ? C.danger : C.gold).beginPath().arc(0, 0, 32, top, top + (Math.PI * 2 * g.d) / g.max).strokePath();
  return [ring, label(scene, x, y, `${g.d}`, { ox: 0.5, color: g.d === 1 ? C.hot : C.ink })];
}

export const CARD_W = 248;
export const CARD_H = 330;
/** 下段に7枚並べたときの、i枚目の中心 */
export const cardX = (i: number): number => PAD_LEFT + CARD_W / 2 + i * (CARD_W + 16);
const PAD_LEFT = (1920 - (CARD_W * 7 + 16 * 6)) / 2;
export const CARD_Y = 1080 - 24 - CARD_H / 2;

/** 素材の絵。変わり種は、右下に性質の印が付く */
export function matArt(scene: Phaser.Scene, x: number, y: number, k: MatId, size: number, trait?: TraitId): Phaser.GameObjects.Container {
  const at = scene.add.container(x, y, [art(scene, 0, 0, `mat_${k}`, size)]);
  if (trait) at.add(art(scene, size * 0.34, size * 0.34, `trait_${trait}`, size * 0.66));
  return at;
}

/** 装備の札。g が null で k もなければ、空き枠。breaks なら、次に使うと壊れると知らせる */
export function gearCard(
  scene: Phaser.Scene,
  o: { tune: Tune; style: StyleId | null; stew: number; id: string; i: number; g: Gear | null; k?: GearId; hint?: string; tags?: [text: string, color: number][]; ring?: number; dim?: boolean; breaks?: boolean; onTap?: (() => void) | null },
): Tile {
  const k = o.g?.k ?? o.k;
  const broken = !!o.g && o.g.d <= 0;
  const tile = new Tile(scene, {
    id: o.id,
    x: cardX(o.i),
    y: CARD_Y,
    w: CARD_W,
    h: CARD_H,
    color: broken || !k ? C.deep : C.panel,
    ring: o.ring,
    onTap: o.onTap,
  });
  if (!k) {
    tile.add(label(scene, 0, 0, t('emptySlot'), { ox: 0.5, color: C.dim }));
    return tile;
  }
  const n = statsOf(o.tune, o.style, o.stew, o.g);
  const words = shortWords(n);
  // 効果が3つ以上ある装備は、短い言葉を2つずつ並べる
  const lines = broken
    ? [t('broken')]
    : o.g?.inside
      ? [tr('jarInside', { n: o.g.inside.length, all: o.tune.extra.jarSize })]
      : words.length > 2
        ? words.reduce<string[]>((rows, w, i) => (i % 2 ? [...rows.slice(0, -1), `${rows.at(-1)} ${w}`] : [...rows, w]), [])
        : effectLines(n);
  const tall = lines.length > 2;
  tile.add([
    art(scene, 0, tall ? -108 : -96, `gear_${k}`, tall ? 84 : 104),
    label(scene, 0, tall ? -48 : -24, t(`gear.${k}`), { ox: 0.5, fit: CARD_W - 20 }),
    rich(scene, 0, tall ? 32 : lines.length > 1 ? 42 : 30, lines.join('\n'), { ox: 0.5, color: C.mut, tips: false, gap: 1.05 }),
  ]);
  const lv = o.g ? o.g.lv : lvOf(o.stew, null);
  if (lv) tile.add(label(scene, CARD_W / 2 - 14, -CARD_H / 2 + 34, t('lvShort', { n: lv + 1 }), { ox: 1, color: C.ok }));
  const tip: [string, string] | null = isJar(k) ? [t(`gear.${k}`), [jarAbout(k, o.tune), insideText(o.g)].filter(Boolean).join('\n')] : lvTip(o.tune, o.stew, k, o.g);
  const word = n.thorns ? 'thorns' : n.block ? 'block' : null;
  if (tip) {
    if (!o.onTap) tile.setInteractive();
    bindTip(scene, tile, tip);
  } else if (!broken && word && o.onTap) bindTip(scene, tile, [t(word), t(`${word}.about`)]);
  if (o.breaks) tile.add(label(scene, 0, 124, t('willBreak'), { ox: 0.5, size: SIZE.body, color: C.hot }));
  else if (o.g) tile.add(durabilityRing(scene, 0, 124, o.g));
  if (o.hint) tile.add(label(scene, -CARD_W / 2 + 16, -CARD_H / 2 + 34, o.hint, { color: C.mut }));
  // できることの印は、左上に丸で並べる
  o.tags?.forEach(([text, color], i) => {
    const y = -CARD_H / 2 + 42 + i * 66;
    tile.add([scene.add.circle(-CARD_W / 2 + 42, y, 30, color), label(scene, -CARD_W / 2 + 42, y, text, { ox: 0.5, color: C.dark })]);
  });
  return tile.setAlpha(o.dim ? 0.45 : 1);
}

/** 素材と数を横に並べる。変わり種を持っていれば、数の後ろに足して示す。x は左端。maxW を超えたら縮める */
export function matRow(scene: Phaser.Scene, x: number, y: number, mats: Mats, size = 60, fine?: FineMats, maxW = Infinity): Phaser.GameObjects.Container {
  const row = scene.add.container(x, y);
  const more = (k: MatId) => (fine ? fineCount(fine, k) : 0);
  const extra = MAT_IDS.some(more);
  let left = 0;
  let right = 0;
  MAT_IDS.forEach((k) => {
    const count = label(scene, left + size + 12, 0, `${mats[k]}`, { size: SIZE.body });
    row.add([art(scene, left + size / 2, 0, `mat_${k}`, size), count]);
    const plus = more(k) ? label(scene, count.x + count.width, 0, `+${more(k)}`, { size: SIZE.body, color: C.gold }) : null;
    if (plus) row.add(plus);
    right = count.x + count.width + (plus?.width ?? 0);
    left += extra ? size + 36 + count.width + (more(k) ? 46 : 0) : size + 74;
  });
  return row.setScale(Math.min(1, maxW / right));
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

/** 初回の説明の板。押せる物には重ねない。x と y は指している所で、shift は板だけを横へずらす幅 */
export function guideBar(scene: Phaser.Scene, x: number, y: number, id: TipId, point: 'left' | 'down', wrap = 900, shift = 0): void {
  const text = rich(scene, 0, 0, tr(`tip.${id}`), { ox: 0.5, wrap, tips: false });
  const [w, h] = [text.width + 60, text.height + 32];
  const [cx, cy] = point === 'left' ? [x + 24 + w / 2, y] : [x + shift, y - 24 - h / 2];
  const tail = point === 'left' ? [22, 0, 22, 40, 0, 20] : [0, 0, 40, 0, 20, 22];
  scene.add.polygon(point === 'left' ? x + 13 : x, point === 'left' ? y : y - 13, tail, C.info);
  // 板が真上にない時は、線でつなぐ
  if (shift) scene.add.rectangle((cx + x) / 2, y - 24, Math.abs(shift), 5, C.info);
  box(scene, cx, cy, w, h, C.deep).setStrokeStyle(5, C.info);
  scene.children.bringToTop(text.setPosition(cx, cy));
}

export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, color: number = C.panel): Phaser.GameObjects.Polygon {
  return box(scene, x + w / 2, y + h / 2, w, h, color);
}

/** 手に入れた称号を知らせる。2つからは、名前を並べる */
export function titleNews(scene: Phaser.Scene, y: number, titles: readonly TitleId[]): void {
  if (titles.length) label(scene, 960, y, t('gotTitle', { name: joinSlash(titles.map((id) => t(`honor.${id}`))) }), { ox: 0.5, color: C.gold });
}

/** 称号の条件と効果 */
export function titleAbout(id: TitleId, { title }: Tune): [how: string, effect: string] {
  switch (id) {
    case 'bare':
      return [tr('honor.bare.how'), tr('honor.bare.eff', { n: title.bareAtk })];
    case 'unhurt':
      return [tr('honor.unhurt.how'), tr('honor.unhurt.eff', { n: title.unhurtBlock })];
    case 'keeper':
      return [tr('honor.keeper.how'), tr('honor.keeper.eff', { n: title.keeperHp })];
    case 'plain':
      return [tr('honor.plain.how'), tr('honor.plain.eff', { n: title.plainMats })];
    case 'deep':
      return [tr('honor.deep.how', { stew: DEEP_STEW }), tr('honor.deep.eff', { n: title.deepHp })];
  }
}
