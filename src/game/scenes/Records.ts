import { STEWS } from '../../core/data/extra.ts';
import { courseDone } from '../../core/progress.ts';
import { t } from '../../i18n/index.ts';
import { session } from '../session.ts';
import { C, PAD, W, label, SIZE } from '../theme.ts';
import { art } from '../ui/art.ts';
import { Tile } from '../ui/Tile.ts';
import { button, stewName } from '../ui/widgets.ts';
import { BaseScene } from './BaseScene.ts';

/** 煮会3に勝った時の記録を選んで、無限煮会から始める */
export class Records extends BaseScene {
  private selected = -1;

  constructor() {
    super('Records');
  }

  override create(): void {
    this.selected = -1;
    super.create();
  }

  protected draw(): void {
    const { records, course } = session.progress;
    label(this, PAD, 74, t('records'), { display: true, size: SIZE.lead });
    label(this, PAD, 148, t('records.note', { n: STEWS, stew: stewName(STEWS + 1) }), { color: C.mut });
    this.backButton();
    records.forEach((r, i) => {
      const w = W - 2 * PAD;
      const on = i === this.selected;
      const tile = new Tile(this, { id: `record${i}`, x: W / 2, y: 262 + i * 142, w, h: 130, color: on ? C.panel2 : C.panel, ring: on ? C.ink : undefined, onTap: () => this.select(i) });
      let x = -w / 2 + 60;
      if (r.style) {
        tile.add([art(this, x, 0, `style_${r.style}`, 90).setAlpha(r.styleOn ? 1 : 0.4), label(this, x + 60, 0, t(`style.${r.style}`), { size: SIZE.body })]);
      }
      x += 440;
      r.owned.forEach((id, n) => tile.add(art(this, x + n * 90, 0, `relic_${id}`, 80).setAlpha(r.equipped.includes(id) ? 1 : 0.4)));
      x = w / 2 - 60 - r.chest.length * 94;
      r.chest.forEach((g, n) => tile.add(art(this, x + (n + 0.5) * 94, 0, `gear_${g.k}`, 84)));
    });
    const go = { id: 'go', x: W / 2, y: 980, w: 760, h: 150, text: t('records.go'), size: SIZE.body };
    const busy = !!course.style && !courseDone(course);
    if (this.selected < 0) button(this, { ...go, onTap: null });
    else if (busy) this.confirmButton({ ...go, sure: t('records.sure'), onTap: () => this.start() });
    else button(this, { ...go, primary: true, onTap: () => this.start() });
  }

  protected override mark(): string {
    return this.selected < 0 ? '' : `${this.selected}`;
  }

  private select(i: number): void {
    this.selected = i;
    this.disarm();
    this.redraw();
  }

  private start(): void {
    session.startRecord(this.selected);
    this.scene.start('Carry');
  }
}
