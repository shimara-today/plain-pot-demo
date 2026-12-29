import { RANKS, RELIC_SLOTS, SERIES, type RelicId } from '../../core/data/relics.ts';
import { toggleRelic } from '../../core/progress.ts';
import { t } from '../../i18n/index.ts';
import { session } from '../session.ts';
import { C, PAD, W, label } from '../theme.ts';
import { art } from '../ui/art.ts';
import { Tile } from '../ui/Tile.ts';
import { relicKind } from '../ui/widgets.ts';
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
    const { owned, equipped } = session.progress;
    label(this, PAD, 84, `${t.relics} ${equipped.length}/${RELIC_SLOTS}`, { display: true, size: 60 });
    label(this, PAD + 520, 88, t.relicsNote, { color: C.mut });
    this.backButton();

    const w = (W - 2 * PAD - 3 * 20) / 4;
    const h = 280;
    SERIES.forEach((s, col) =>
      RANKS.forEach((rank, row) => {
        const id: RelicId = `${s}${rank}`;
        const have = owned.includes(id);
        const on = equipped.includes(id);
        const free = on || equipped.length < RELIC_SLOTS;
        const tile = new Tile(this, {
          id,
          x: PAD + w / 2 + col * (w + 20),
          y: 180 + h / 2 + row * (h + 16),
          w,
          h,
          color: have ? C.panel2 : C.deep,
          ring: on ? C.hot : undefined,
          onTap: have && free ? () => this.toggle(id) : null,
        });
        tile.add(relicKind(this, -w / 2 + 24, -100, s, rank, have ? C.hot : C.line));
        if (!have) {
          tile.add(label(this, 0, 20, t.unknown, { ox: 0.5, color: C.line, size: 48 }));
          return;
        }
        const [name, text] = t.relic[id];
        tile.add([
          art(this, w / 2 - 60, -84, `relic_${id}`, 80),
          label(this, -w / 2 + 24, -32, name, { size: 46 }),
          label(this, -w / 2 + 24, 60, text, { wrap: w - 44, color: C.mut }).setLineSpacing(-6),
        ]);
        if (!free) tile.setAlpha(0.6);
      }),
    );
  }

  protected override mark(): string {
    return session.progress.equipped.join('+');
  }

  private toggle(id: RelicId): void {
    if (toggleRelic(session.progress, id)) session.saveProgress();
    this.redraw();
  }
}
