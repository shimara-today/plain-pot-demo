import { activeStyle } from '../../core/progress.ts';
import { t } from '../../i18n/index.ts';
import type { BgmKey } from '../../assets/manifest.ts';
import { VOLUME_MAX } from '../../platform/save.ts';
import { audio } from '../audio.ts';
import { Fx } from '../fx/Fx.ts';
import { session } from '../session.ts';
import { C, H, W, label, SIZE } from '../theme.ts';
import { openCustom } from '../../custom/panel.ts';
import { art } from '../ui/art.ts';
import { Tile } from '../ui/Tile.ts';
import { button } from '../ui/widgets.ts';
import { BaseScene } from './BaseScene.ts';

const CUSTOM_TAPS = 7;

/** 設定。言語の切り替えは、後でここに足す */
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

  /** 開く前の曲を続ける。大釜から開いた時は、音量を試せるように鳴らす */
  protected override music(): BgmKey | undefined {
    return audio.silent ? 'bgm_hunt' : undefined;
  }

  /** 音量。−と＋で1段ずつ変え、変えた大きさで音を鳴らす。x は中央 */
  private volume(x: number, y: number, key: 'sfx' | 'bgm'): void {
    const now = session.settings[key];
    const at = { y, w: 130, h: 130, size: SIZE.lead };
    const set = (n: number) => () => {
      session.change({ [key]: n });
      if (key === 'sfx') audio.play('sfx_slash');
      this.redraw();
    };
    label(this, x - 330, y, t(`set.${key}`), { size: SIZE.body });
    button(this, { ...at, id: `${key}_down`, x: x - 100, text: t('minus'), onTap: now > 0 ? set(now - 1) : null });
    button(this, { ...at, id: `${key}_up`, x: x + 270, text: t('plus'), onTap: now < VOLUME_MAX ? set(now + 1) : null });
    if (!now) label(this, x + 85, y, t('off'), { size: SIZE.body, ox: 0.5, color: C.mut });
    else for (let i = 0; i < VOLUME_MAX; i++) this.add.rectangle(x + 85 + (i - 2) * 42, y, 30, 34 + i * 10, i < now ? C.gold : C.line);
  }

  protected draw(): void {
    label(this, W / 2, 110, t('settings'), { display: true, size: SIZE.top, ox: 0.5 });
    this.backButton();
    const at = { w: 700, h: 140, size: SIZE.body };
    const [left, right] = [W / 2 - 370, W / 2 + 370];
    this.volume(left, 290, 'sfx');
    this.volume(right, 290, 'bgm');
    const { shake } = session.settings;
    button(this, { ...at, id: 'shake', x: left, y: 460, text: t('set.shake', { on: t(shake ? 'on' : 'off') }), onTap: () => this.setShake(!shake) });
    button(this, { ...at, id: 'howto', x: right, y: 460, text: t('howto'), onTap: () => this.openHowto() });
    button(this, { ...at, id: 'chart', x: left, y: 620, text: t('chartButton'), onTap: () => this.openChart(session.tune, activeStyle(session.course)) });
    button(this, { ...at, id: 'titles', x: right, y: 620, text: t('titles'), onTap: () => this.scene.start('Titles') });
    button(this, { ...at, id: 'guide', x: left, y: 780, text: t('extraGuide'), onTap: () => this.openExtraGuide() });
    button(this, { ...at, id: 'log', x: right, y: 780, text: t('log.last'), onTap: session.log.length ? () => this.openLog() : null });
    if (this.from !== 'Title') button(this, { ...at, id: 'title', x: left, y: 940, text: t('toTitle'), onTap: () => this.scene.start('Title') });
    button(this, { ...at, id: 'records', x: right, y: 940, text: t('records.own'), onTap: () => this.scene.start('Records', { from: 'Settings', tab: 'own' }) });
    const gear = new Tile(this, { id: 'custom', x: W - 90, y: H - 90, w: 130, h: 130, onTap: () => this.tapGear() });
    gear.add(art(this, 0, 0, 'icon_gear', 66));
    if (this.taps > 2) label(this, W - 180, H - 90, t('custom.left', { n: CUSTOM_TAPS - this.taps }), { color: C.mut, ox: 1 });
  }

  /** 揺れを入れた時は、どのくらい揺れるかを見せる */
  private setShake(shake: boolean): void {
    session.change({ shake });
    this.redraw();
    new Fx(this).quake(0.9, 220);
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
