import type Phaser from 'phaser';
import { isExtra } from '../../core/data/extra.ts';
import { RANKS, relicSlots, SERIES, type RelicId } from '../../core/data/relics.ts';
import { canToggleRelic, stackOf } from '../../core/progress.ts';
import { t } from '../../i18n/index.ts';
import { session } from '../session.ts';
import { C, PAD, W, box, css, label, SIZE } from '../theme.ts';
import { art } from '../ui/art.ts';
import { rich } from '../ui/rich.ts';
import { Tile } from '../ui/Tile.ts';
import { bindTip } from '../ui/tip.ts';
import { relicAbout, relicKind, relicsText } from '../ui/widgets.ts';
import { BaseScene } from './BaseScene.ts';

export class Relics extends BaseScene {
  private from = 'Title';

  constructor() {
    super('Relics');
  }

  init(data: { from?: string }): void {
    this.from = data.from ?? 'Title';
  }

  protected override back(): void {
    this.scene.start(this.from);
  }

  protected draw(): void {
    const { owned, progress } = session;
    const { equipped } = progress.course;
    const slots = relicSlots(session.stew);
    label(this, PAD, 84, relicsText(owned.length ? equipped.length : 0, session.stew), { display: true, size: SIZE.lead });
    label(this, PAD + 470, 88, t('codexButton', { n: progress.codex.length }), { size: SIZE.body });
    label(this, PAD + 800, 88, t('relicsNote', { n: slots }), { color: C.mut });
    this.backButton();

    const w = (W - 2 * PAD - 3 * 20) / 4;
    const h = 280;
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
          y: 180 + h / 2 + row * (h + 16),
          w,
          h,
          color: have ? C.panel2 : C.deep,
          ring: on ? C.ink : undefined,
          onTap: free ? () => this.toggle(id) : null,
        });
        tile.add(relicKind(this, -w / 2 + 24, -100, s, rank, have ? C.gold : seen ? C.mut : C.dim));
        if (!seen) {
          tile.add(label(this, 0, 20, t('unknown'), { ox: 0.5, color: C.dim, size: SIZE.body }));
          return;
        }
        // 無限煮会に入ったら、重ねた後の効果を出す
        const count = have ? (progress.course.counts[id] ?? 1) : 1;
        const stack = have ? stackOf(progress.course, id, session.stew) : 1;
        const [name, text] = [t(`relic.${id}`), relicAbout(id, stack, have && isExtra(session.stew))];
        tile.add([
          art(this, w / 2 - 60, -84, `relic_${id}`, 80),
          label(this, -w / 2 + 24, -20, name, { size: SIZE.body }),
          rich(this, -w / 2 + 24, 66, text, { wrap: w - 44, color: C.mut, tips: false }),
        ]);
        if (count > 1) tile.add(label(this, w / 2 - 16, -52, t('times', { n: count }), { ox: 1, color: C.ok }).setStroke(css(C.deep), 10));
        // 図鑑だけに残っている物は、暗い地に本の印を付ける
        if (!have) tile.add(this.codexMark(w / 2 - 60, -16).setScale(0.75));
        else if (!free && !on) tile.setAlpha(0.6);
      }),
    );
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
    return session.course.equipped.join('+');
  }

  private toggle(id: RelicId): void {
    session.toggleRelic(id);
    this.redraw();
  }
}
