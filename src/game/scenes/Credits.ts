import { AUTHOR, sourcesOf, WORKS } from '../../assets/credits.ts';
import { t } from '../../i18n/index.ts';
import { C, label, PAD, SIZE, W } from '../theme.ts';
import { joinItems } from '../ui/words.ts';
import { BaseScene } from './BaseScene.ts';

/** 作者、絵と音の作り方、使わせてもらっている物 */
export class Credits extends BaseScene {
  constructor() {
    super('Credits');
  }

  /** 開く前の曲を続ける */
  protected override music(): undefined {}

  protected override back(): void {
    this.scene.start('Settings');
  }

  protected draw(): void {
    label(this, PAD, 84, t('credits'), { display: true, size: SIZE.head });
    this.backButton();
    const rows: [head: string, text: string, note?: string][] = [
      [t('credits.author'), AUTHOR],
      ...sourcesOf().map((s): [string, string, string?] => {
        const head = t(s.art && s.sound ? 'credits.artSound' : s.art ? 'credits.art' : 'credits.sound');
        return s.origin === 'ai' ? [head, t('credits.ai', { name: s.author })] : [head, s.author, s.license];
      }),
      ...WORKS.map((w): [string, string, string] => [t(`credits.${w.kind}`), w.name, joinItems([w.author, w.license])]),
    ];
    let y = 250;
    for (const [head, text, note] of rows) {
      label(this, PAD + 60, y, head, { color: C.mut });
      label(this, 480, y, text, { size: SIZE.body });
      if (note) label(this, 480, y + 58, note, { color: C.mut });
      y += note ? 150 : 110;
    }
    label(this, W / 2, 1020, t('credits.files'), { ox: 0.5, color: C.mut });
  }
}
