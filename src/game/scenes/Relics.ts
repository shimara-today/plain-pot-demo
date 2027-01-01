import type Phaser from 'phaser';
import { isExtra } from '../../core/data/extra.ts';
import { countOf, RANKS, relicSlots, SERIES, type RelicId } from '../../core/data/relics.ts';
import { activeStyle, canToggleRelic, courseDone, stackOf, usedSlots } from '../../core/progress.ts';
import { t } from '../../i18n/index.ts';
import { session } from '../session.ts';
import { C, PAD, W, box, css, label, SIZE } from '../theme.ts';
import { art } from '../ui/art.ts';
import { rich } from '../ui/rich.ts';
import { Tile } from '../ui/Tile.ts';
import { bindTip } from '../ui/tip.ts';
import { relicAbout, relicKind, relicsText, styleAbout } from '../ui/widgets.ts';
import { BaseScene } from './BaseScene.ts';

export class Relics extends BaseScene {
  private from = 'Title';

  constructor() {
    super('Relics');
  }

  init(data: { from?: string }): void {
    this.from = data.from ?? 'Title';
  }

  /** 開く前の曲を続ける */
  protected override music(): undefined {}

  protected override back(): void {
    this.scene.start(this.from);
  }

  protected draw(): void {
    const { owned, progress } = session;
    const { course } = progress;
    const { equipped } = course;
    const slots = relicSlots(session.stew);
    label(this, PAD, 84, relicsText(courseDone(course) ? 0 : usedSlots(course), session.stew), { display: true, size: SIZE.lead });
    label(this, PAD + 470, 88, t('codexButton', { n: progress.codex.length }), { size: SIZE.body });
    label(this, PAD + 800, 88, t(isExtra(session.stew) ? 'relicsNoteExtra' : 'relicsNote', { n: slots }), { color: C.mut });
    this.backButton();

    const w = (W - 2 * PAD - 3 * 20) / 4;
    const h = 232;
    this.drawStyle();
    SERIES.forEach((s, col) =>
      RANKS.forEach((rank, row) => {
        const id: RelicId = `${s}${rank}`;
        const have = owned.includes(id);
        const seen = have || progress.codex.includes(id);
        const on = have && equipped.includes(id);
        const free = have && session.canToggle && canToggleRelic(progress.course, id, session.stew);
        const tile = new Tile(this, {
          id,
          x: PAD + w / 2 + col * (w + 20),
          y: 330 + h / 2 + row * (h + 14),
          w,
          h,
          // 付けている物だけを明るくする
          color: on ? C.panel2 : have ? C.panel : C.deep,
          ring: on ? C.ink : undefined,
          onTap: free ? () => this.toggle(id) : null,
        });
        tile.add(relicKind(this, -w / 2 + 24, -84, s, rank, have ? C.gold : seen ? C.mut : C.dim));
        if (!seen) {
          tile.add(label(this, 0, 20, t('unknown'), { ox: 0.5, color: C.dim, size: SIZE.body }));
          return;
        }
        // 無限煮会に入ったら、重ねた後の効果を出す
        const count = have ? (progress.course.counts[id] ?? 1) : 1;
        const stack = on ? countOf(equipped, id) : have ? stackOf(progress.course, id, session.stew) : 1;
        const [name, text] = [t(`relic.${id}`), relicAbout(id, stack, have && isExtra(session.stew))];
        tile.add([
          art(this, w / 2 - 50, -72, `relic_${id}`, 66),
          label(this, -w / 2 + 24, -24, name, { size: SIZE.body }),
          rich(this, -w / 2 + 24, 58, text, { wrap: w - 44, color: C.mut, tips: false }),
        ]);
        if (count > 1) tile.add(label(this, w / 2 - 12, -50, on && stack < count ? t('relicPart', { n: stack, all: count }) : t('times', { n: count }), { ox: 1, color: C.ok }).setStroke(css(C.deep), 10));
        // 図鑑だけに残っている物は、暗い地に本の印を付ける
        if (!have) tile.add(this.codexMark(w / 2 - 116, -74).setScale(0.75)).setAlpha(0.45);
        else if (!free && !on) tile.setAlpha(0.6);
      }),
    );
  }

  /** 一番上の段：初期煮物。コースの最初に選んだ1つだけ */
  private drawStyle(): void {
    const { course } = session;
    const style = courseDone(course) ? null : course.style;
    const on = !!style && !!activeStyle(course);
    const free = !!style && session.canToggleStyle;
    const w = W - 2 * PAD;
    const tile = new Tile(this, { id: 'style', x: W / 2, y: 240, w, h: 140, color: on ? C.panel2 : style ? C.panel : C.deep, ring: on ? C.ink : undefined, onTap: free ? () => this.swapStyle() : null });
    if (!style) {
      tile.add(label(this, 0, 0, t('stylesNone'), { ox: 0.5, color: C.dim }));
      return;
    }
    tile.add([
      art(this, -w / 2 + 80, 0, `style_${style}`, 100),
      label(this, -w / 2 + 160, -32, t(`style.${style}`), { size: SIZE.body }),
      rich(this, -w / 2 + 160, 32, styleAbout(style, session.tune).replaceAll('\n', ''), { color: C.mut, tips: false }),
      label(this, w / 2 - 30, -32, t('style'), { ox: 1, color: C.gold }),
    ]);
    if (!free && !on) tile.setAlpha(0.6);
  }

  private swapStyle(): void {
    session.toggleStyle();
    this.redraw();
  }

  private codexMark(x: number, y: number): Phaser.GameObjects.Container {
    const book = this.add.container(x, y, [
      box(this, 0, 0, 52, 64, C.mut),
      this.add.rectangle(-14, 0, 6, 64, C.deep),
      this.add.rectangle(8, -14, 24, 6, C.deep),
      this.add.rectangle(8, 2, 24, 6, C.deep),
    ]);
    book.setSize(90, 90).setInteractive();
    bindTip(this, book, [t('codex'), t('codex.about')], true);
    return book;
  }

  protected override mark(): string {
    const { course } = session;
    return [activeStyle(course), ...course.equipped].filter(Boolean).join('+');
  }

  private toggle(id: RelicId): void {
    session.toggleRelic(id);
    this.redraw();
  }
}
