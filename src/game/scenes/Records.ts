import { STEWS } from '../../core/data/extra.ts';
import { PRESET_IDS, PRESETS } from '../../core/data/presets.ts';
import { countOf } from '../../core/data/relics.ts';
import { courseDone, type CourseRecord } from '../../core/progress.ts';
import { t } from '../../i18n/index.ts';
import { session } from '../session.ts';
import { C, PAD, W, css, label, SIZE } from '../theme.ts';
import { art } from '../ui/art.ts';
import { Tile } from '../ui/Tile.ts';
import { button } from '../ui/widgets.ts';
import type { Backdrop } from '../ui/backdrop.ts';
import { BaseScene } from './BaseScene.ts';

const TABS = ['default', 'own'] as const;
type Tab = (typeof TABS)[number];

/** 無限煮会入口。デフォルト記録か、煮会3に勝った自分の記録を選んで始める */
export class Records extends BaseScene {
  private tab: Tab = 'default';
  private selected = -1;
  /** 戻る先の画面 */
  private from = 'Title';

  constructor() {
    super('Records');
  }

  init(data: { from?: string; tab?: Tab }): void {
    this.from = data.from ?? 'Title';
    // 自分の記録があれば、そちらから開く
    this.tab = data.tab ?? (session.progress.records.length ? 'own' : 'default');
    this.selected = -1;
  }

  /** 開く前の曲を続ける */
  protected override music(): undefined {}

  protected override back(): void {
    this.scene.start(this.from);
  }

  /** 今の見出しに並ぶ記録と、その名前 */
  private get list(): { name: string; record: CourseRecord }[] {
    if (this.tab === 'default') return PRESET_IDS.map((id) => ({ name: t(`preset.${id}`), record: PRESETS[id] }));
    return session.progress.records.map((record) => ({ name: record.style ? t(`style.${record.style}`) : '', record }));
  }

  protected override backdrop(): Backdrop {
    return 'camp';
  }

  protected draw(): void {
    const { course } = session.progress;
    label(this, PAD, 84, t('records'), { display: true, size: SIZE.lead, fit: 530 });
    TABS.forEach((tab, i) => {
      const on = this.tab === tab;
      button(this, { id: `tab_${tab}`, x: 820 + i * 480, y: 84, w: 460, h: 130, text: t(`records.${tab}`), color: on ? C.panel2 : C.deep, ring: on ? C.ink : undefined, onTap: () => this.open(tab) });
    });
    this.backButton();

    const { list } = this;
    if (!list.length) label(this, W / 2, 480, t('records.empty', { n: STEWS }), { ox: 0.5, color: C.mut });
    list.forEach(({ name, record: r }, i) => {
      const w = W - 2 * PAD;
      const on = i === this.selected;
      const tile = new Tile(this, { id: `record${i}`, x: W / 2, y: 262 + i * 142, w, h: 130, color: on ? C.panel2 : C.panel, ring: on ? C.ink : undefined, onTap: () => this.select(i) });
      let x = -w / 2 + 60;
      if (r.style) {
        tile.add([art(this, x, 0, `style_${r.style}`, 90).setAlpha(r.styleOn ? 1 : 0.4), label(this, x + 60, 0, name, { size: SIZE.body, fit: 330 })]);
      }
      x += 440;
      r.owned.forEach((id, n) => {
        const stack = countOf(r.equipped, id);
        tile.add(art(this, x + n * 110, 0, `relic_${id}`, 80).setAlpha(stack ? 1 : 0.4));
        if (stack > 1) tile.add(label(this, x + n * 110 + 20, 30, t('times', { n: stack }), { color: C.ok }).setStroke(css(C.deep), 10));
      });
      x = w / 2 - 60 - r.chest.length * 94;
      r.chest.forEach((g, n) => tile.add(art(this, x + (n + 0.5) * 94, 0, `gear_${g.k}`, 84)));
    });

    if (!list.length) return;
    const go = { id: 'go', x: W / 2, y: 980, w: 760, h: 150, text: t('records.go'), size: SIZE.body };
    const busy = !!course.style && !courseDone(course);
    if (this.selected < 0) button(this, { ...go, onTap: null });
    else if (busy) this.confirmButton({ ...go, sure: t('records.sure'), onTap: () => this.start() });
    else button(this, { ...go, primary: true, onTap: () => this.start() });
  }

  protected override mark(): string {
    return `${this.tab}:${this.selected < 0 ? '' : this.selected}`;
  }

  private open(tab: Tab): void {
    this.tab = tab;
    this.selected = -1;
    this.disarm();
    this.redraw();
  }

  private select(i: number): void {
    this.selected = i;
    this.disarm();
    this.redraw();
  }

  private start(): void {
    session.startRecord(this.list[this.selected]!.record);
    this.scene.start('Carry');
  }
}
