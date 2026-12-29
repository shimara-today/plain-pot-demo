import { STEWS } from '../../core/progress.ts';
import { t } from '../../i18n/index.ts';
import { session } from '../session.ts';
import { C, W, label } from '../theme.ts';
import { art } from '../ui/art.ts';
import { button, panel } from '../ui/widgets.ts';
import { BaseScene } from './BaseScene.ts';

/** コースが終わった時の成績 */
export class Final extends BaseScene {
  constructor() {
    super('Final');
  }

  override create(): void {
    session.run = null;
    super.create();
  }

  protected draw(): void {
    const { stews } = session.course;
    const { codex } = session.progress;
    const wins = stews.filter((h) => h.win).length;
    label(this, W / 2, 130, t('finalTitle', { wins }), { display: true, size: 90, ox: 0.5, color: wins === STEWS ? C.ok : C.ink });

    stews.forEach((h, i) => {
      const y = 320 + i * 160;
      const x = 200;
      panel(this, x, y - 70, W - 2 * x, 140, C.deep);
      label(this, x + 50, y, t('finalStew', { n: i + 1 }), { size: 50 });
      label(this, x + 250, y, h.win ? t('finalWin') : t('finalLose', { fight: h.fight }), { size: 50, color: h.win ? C.ok : C.hot });
      label(this, x + 700, y, t('finalTurns', { n: h.turns }), { size: 46, color: C.mut });
      if (h.relic) {
        art(this, x + 1000, y, `relic_${h.relic}`, 100);
        label(this, x + 1076, y, t(`relic.${h.relic}`), { size: 46 });
      } else label(this, x + 950, y, t('finalNoRelic'), { size: 46, color: C.line });
    });

    label(this, W / 2, 780, t('finalNote', { n: codex.length }), { ox: 0.5, size: 44, color: C.mut });
    const y = 930;
    button(this, { id: 'title', x: W / 2 - 600, y, w: 460, h: 160, text: t('toTitle'), onTap: () => this.back() });
    button(this, {
      id: 'again', x: W / 2, y, w: 660, h: 160, text: t('newCourse'), primary: true, size: 60,
      onTap: () => {
        session.openCourse();
        this.scene.start('Style');
      },
    });
    button(this, { id: 'relics', x: W / 2 + 600, y, w: 460, h: 160, text: t('codexButton', { n: codex.length }), onTap: codex.length ? () => this.scene.start('Relics', { from: 'Final' }) : null });
  }
}
