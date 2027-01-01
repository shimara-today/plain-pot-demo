import { guessLang, LANG_NAMES, LANGS, type Lang } from '../../i18n/langs.ts';
import { chooseLang } from '../lang.ts';
import { session } from '../session.ts';
import { H, W } from '../theme.ts';
import { button } from '../ui/widgets.ts';
import { BaseScene } from './BaseScene.ts';

const COLS = 3;

/** 初めて開いた時にタイトルの前に出し、後からは設定で開く。知らない言語を読まずに選べるよう、ほかの文は置かない */
export class Language extends BaseScene {
  private from: string | undefined;
  /** 選んだ言語を読んでいる間は、次を押せない */
  private busy = false;

  constructor() {
    super('Language');
  }

  init(data: { from?: string }): void {
    this.from = data.from;
    this.busy = false;
  }

  protected override back(): void {
    if (this.from) this.scene.start(this.from);
  }

  protected override music(): undefined {}

  protected override readonly backdrop = 'forest';

  /** 明るくする言語。今の言語か、初めてなら端末の言語 */
  protected override mark(): Lang {
    return session.settings.lang ?? guessLang(navigator.languages);
  }

  protected draw(): void {
    const now = this.mark();
    LANGS.forEach((lang, i) =>
      button(this, {
        id: `lang_${lang}`, x: W / 2 + ((i % COLS) - 1) * 600, y: H / 2 + (Math.floor(i / COLS) - 1) * 250, w: 560, h: 200,
        text: LANG_NAMES[lang], primary: lang === now, onTap: () => void this.choose(lang),
      }),
    );
    if (this.from) this.backButton();
  }

  private async choose(lang: Lang): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    await chooseLang(lang);
    this.scene.start(this.from ?? 'Title');
  }
}
