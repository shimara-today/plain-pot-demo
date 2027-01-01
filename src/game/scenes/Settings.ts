import { activeStyle } from '../../core/progress.ts';
import { t } from '../../i18n/index.ts';
import { session } from '../session.ts';
import { C, H, W, label, SIZE } from '../theme.ts';
import { openCustom } from '../../custom/panel.ts';
import { art } from '../ui/art.ts';
import { Tile } from '../ui/Tile.ts';
import { button } from '../ui/widgets.ts';
import { BaseScene } from './BaseScene.ts';

const CUSTOM_TAPS = 7;

/** 設定。音量と言語の切り替えは、後でここに足す */
export class Settings extends BaseScene {
  /** 歯車を続けて押した回数と、最後に押した時刻 */
  private taps = 0;
  private tapped = 0;
  /** 戻る先の画面 */
  private from = 'Title';
  private closeCustom: (() => void) | null = null;

  constructor() {
    super('Settings');
  }

  init(data: { from?: string }): void {
    // 称号の画面から戻った時は、前の戻り先のまま
    if (data.from) this.from = data.from;
  }

  protected override back(): void {
    this.scene.start(this.from);
  }

  override create(): void {
    this.taps = 0;
    this.events.once('shutdown', () => this.closeCustom?.());
    super.create();
  }

  protected draw(): void {
    label(this, W / 2, 150, t('settings'), { display: true, size: SIZE.top, ox: 0.5 });
    this.backButton();
    const at = { w: 700, h: 160, size: SIZE.lead };
    const [left, right] = [W / 2 - 370, W / 2 + 370];
    button(this, { ...at, id: 'howto', x: left, y: 390, text: t('howto'), onTap: () => this.openHowto() });
    button(this, { ...at, id: 'chart', x: right, y: 390, text: t('chartButton'), onTap: () => this.openChart(session.tune, activeStyle(session.course)) });
    button(this, { ...at, id: 'titles', x: left, y: 580, text: t('titles'), onTap: () => this.scene.start('Titles') });
    button(this, { ...at, id: 'guide', x: right, y: 580, text: t('extraGuide'), onTap: () => this.openExtraGuide() });
    button(this, { ...at, id: 'log', x: left, y: 770, text: t('log.last'), onTap: session.log.length ? () => this.openLog() : null });
    if (this.from !== 'Title') button(this, { ...at, id: 'title', x: right, y: 770, text: t('toTitle'), onTap: () => this.scene.start('Title') });
    const gear = new Tile(this, { id: 'custom', x: W - 90, y: H - 90, w: 130, h: 130, onTap: () => this.tapGear() });
    gear.add(art(this, 0, 0, 'icon_gear', 64));
    if (this.taps > 2) label(this, W - 180, H - 90, t('custom.left', { n: CUSTOM_TAPS - this.taps }), { color: C.mut, ox: 1 });
  }

  /** 7回続けて押すと、カスタムゲームの画面を開く */
  private tapGear(): void {
    const now = performance.now();
    this.taps = now - this.tapped < 2000 ? this.taps + 1 : 1;
    this.tapped = now;
    if (this.taps >= CUSTOM_TAPS) {
      this.taps = 0;
      this.closeCustom = openCustom(() => this.scene.start('Style'));
    }
    this.redraw();
  }
}
