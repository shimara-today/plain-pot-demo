import { LANG_NAMES, LANGS, type Lang } from '../../i18n/index.ts';
import { useLang } from '../lang.ts';
import { session } from '../session.ts';
import { H, SIZE, W } from '../theme.ts';
import type { Backdrop } from '../ui/backdrop.ts';
import { button } from '../ui/widgets.ts';
import { BaseScene } from './BaseScene.ts';

/** 初めて開いた時だけ、タイトルの前に出す。知らない言語を読まずに選べるよう、ほかの文は置かない */
export class Language extends BaseScene {
  constructor() {
    super('Language');
  }

  protected override back(): void {}

  protected override backdrop(): Backdrop {
    return 'forest';
  }

  protected draw(): void {
    LANGS.forEach((lang, i) => button(this, { id: `lang_${lang}`, x: W / 2, y: H / 2 + (i - (LANGS.length - 1) / 2) * 260, w: 760, h: 210, text: LANG_NAMES[lang], size: SIZE.head, onTap: () => this.choose(lang) }));
  }

  private choose(lang: Lang): void {
    session.change({ lang });
    useLang(lang);
    this.scene.start('Title');
  }
}
