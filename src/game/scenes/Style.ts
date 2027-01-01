import { STYLE_GEAR, type StyleId } from '../../core/data/styles.ts';
import { t } from '../../i18n/index.ts';
import { session } from '../session.ts';
import { C, W, label, SIZE } from '../theme.ts';
import { art } from '../ui/art.ts';
import { rich } from '../ui/rich.ts';
import { Tile } from '../ui/Tile.ts';
import { button, styleAbout } from '../ui/widgets.ts';
import type { Backdrop } from '../ui/backdrop.ts';
import { BaseScene } from './BaseScene.ts';

/** コースの最初に、初期煮物を選ぶ */
export class Style extends BaseScene {
  private selected: StyleId | null = null;

  constructor() {
    super('Style');
  }

  override create(): void {
    this.selected = null;
    super.create();
  }

  protected override backdrop(): Backdrop {
    return 'camp';
  }

  protected draw(): void {
    const { offer } = session.course;
    label(this, W / 2, 96, t('styleTitle'), { display: true, size: SIZE.head, ox: 0.5 });
    this.corner();
    offer.forEach((s, i) => {
      const x = W / 2 + (i - (offer.length - 1) / 2) * 600;
      const on = this.selected === s;
      const tile = new Tile(this, { id: `style_${s}`, x, y: 510, w: 560, h: 660, color: on ? C.panel2 : C.panel, ring: on ? C.ink : undefined, onTap: () => this.select(s) });
      const gear = STYLE_GEAR[s];
      tile.add([
        art(this, 0, -224, `style_${s}`, 150),
        label(this, 0, -104, t(`style.${s}`), { display: true, size: SIZE.body, ox: 0.5 }),
        rich(this, 0, -44, styleAbout(s, session.tune), { ox: 0.5, oy: 0, wrap: 530, tips: false }),
        label(this, 0, 180, t('styleGear'), { ox: 0.5, color: C.mut }),
        ...gear.map((k, n) => art(this, (n - (gear.length - 1) / 2) * 110, 256, `gear_${k}`, 90)),
      ]);
    });
    const pick = this.selected;
    button(this, { id: 'go', x: W / 2, y: 960, w: 700, h: 150, text: t('styleStart'), primary: true, size: SIZE.lead, onTap: pick ? () => this.start(pick) : null });
  }

  protected override mark(): string {
    return this.selected ?? '';
  }

  private select(s: StyleId): void {
    this.selected = s;
    this.redraw();
  }

  private start(s: StyleId): void {
    if (session.chooseStyle(s)) this.scene.start('Battle');
  }
}
