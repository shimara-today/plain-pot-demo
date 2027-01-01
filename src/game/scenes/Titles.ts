import { TITLE_IDS } from '../../core/data/titles.ts';
import { t } from '../../i18n/index.ts';
import { session } from '../session.ts';
import { C, PAD, W, label, SIZE } from '../theme.ts';
import { rich } from '../ui/rich.ts';
import { Tile } from '../ui/Tile.ts';
import { titleAbout } from '../ui/widgets.ts';
import { BaseScene } from './BaseScene.ts';

/** 称号の一覧と、付け外し */
export class Titles extends BaseScene {
  constructor() {
    super('Titles');
  }

  /** 開く前の曲を続ける */
  protected override music(): undefined {}

  protected override back(): void {
    this.scene.start('Settings');
  }

  protected draw(): void {
    const { titles, title } = session.progress;
    const head = label(this, PAD, 84, t('titles'), { display: true, size: SIZE.head });
    label(this, PAD + head.width + 40, 92, t('titles.note'), { color: C.mut });
    this.backButton();
    TITLE_IDS.forEach((id, i) => {
      const have = titles.includes(id);
      const on = title === id;
      const w = W - 2 * PAD;
      const tile = new Tile(this, { id: `title_${id}`, x: W / 2, y: 258 + i * 172, w, h: 156, color: have ? C.panel2 : C.deep, ring: on ? C.ink : undefined, onTap: have ? () => this.wear(id) : null });
      const [how, effect] = titleAbout(id, session.tune);
      tile.add([
        label(this, -w / 2 + 40, -34, t(`honor.${id}`), { size: SIZE.body, color: have ? C.ink : C.dim }),
        rich(this, -w / 2 + 40, 36, how, { color: C.mut, tips: false }),
        rich(this, 250, 0, effect, { size: SIZE.body, color: have ? C.ink : C.dim, tips: false, wrap: 640 }),
      ]);
      if (on) tile.add(label(this, w / 2 - 30, -48, t('titles.on'), { ox: 1, color: C.ok }));
    });
  }

  protected override mark(): string {
    return session.progress.title ?? '';
  }

  private wear(id: (typeof TITLE_IDS)[number]): void {
    session.wearTitle(id);
    this.redraw();
  }
}
