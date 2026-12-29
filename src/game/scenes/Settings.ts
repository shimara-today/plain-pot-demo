import { t } from '../../i18n/index.ts';
import { session } from '../session.ts';
import { W, label } from '../theme.ts';
import { button } from '../ui/widgets.ts';
import { BaseScene } from './BaseScene.ts';

/** 設定。音量と言語の切り替えは、後でここに足す */
export class Settings extends BaseScene {
  constructor() {
    super('Settings');
  }

  protected draw(): void {
    label(this, W / 2, 150, t('settings'), { display: true, size: 90, ox: 0.5 });
    this.backButton();
    const lines = () => (['help.title0', 'help.title1', 'help.title2', 'help.title3', 'help.title4', 'help.title5'] as const).map((k) => t(k));
    const at = { x: W / 2, w: 700, h: 160, size: 56 };
    button(this, { ...at, id: 'howto', y: 420, text: t('howto'), onTap: () => this.openHelp(lines(), true) });
    button(this, { ...at, id: 'chart', y: 620, text: t('chartButton'), onTap: () => this.openChart(session.tune, session.course.style) });
  }
}
