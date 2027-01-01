import { STEWS } from '../../core/data/extra.ts';
import { canExtend } from '../../core/progress.ts';
import { t } from '../../i18n/index.ts';
import { session } from '../session.ts';
import { C, W, label, SIZE } from '../theme.ts';
import { art } from '../ui/art.ts';
import { Tile } from '../ui/Tile.ts';
import { button, stewName, titleNews } from '../ui/widgets.ts';
import type { Backdrop } from '../ui/backdrop.ts';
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

  protected override mark(): string {
    return canExtend(session.course) ? 'choose' : '';
  }

  protected override backdrop(): Backdrop {
    return 'wall';
  }

  protected draw(): void {
    const { stews } = session.course;
    const { codex, best } = session.progress;
    const wins = stews.filter((h) => h.win).length;
    const choose = canExtend(session.course);
    const n = stews.length;
    const title = choose ? t('finalChoose', { stew: stewName(n) }) : n > STEWS ? t('finalExtra', { stew: stewName(n), wins }) : t('finalTitle', { all: STEWS, wins });
    label(this, W / 2, 130, title, { display: true, size: n > STEWS ? SIZE.head : SIZE.top, ox: 0.5, fit: 1100, color: choose || wins === STEWS ? C.ok : C.ink });
    if (session.course.custom) label(this, 40, 200, t('custom'), { size: SIZE.body, color: C.mut });
    if (best > STEWS) label(this, W / 2, 210, t('bestRecord', { n: stewName(best) }), { ox: 0.5, color: C.mut });

    button(this, { id: 'log', x: 160, y: 84, w: 240, h: 130, text: t('log.all'), onTap: session.log.length ? () => this.openLog(0) : null });
    // 無限煮会まで進んだら、直近の3つの煮会だけを並べる
    const first = Math.max(0, n - STEWS);
    stews.slice(first).forEach((h, i) => {
      const y = 320 + i * 160;
      const x = 200;
      const stew = first + i + 1;
      // 行を押すと、その煮会のログを出す。記録から始めたコースには、前の煮会のログがない
      const seen = this.hasLog(stew);
      new Tile(this, { id: `stew${stew}`, x: W / 2, y, w: W - 260, h: 140, color: seen ? C.panel : C.deep, onTap: seen ? () => this.openLog(stew) : null });
      if (seen) label(this, W - 150, y, t('log'), { ox: 1, color: C.mut });
      label(this, x + 50, y, stewName(stew), { size: SIZE.body });
      label(this, x + 380, y, h.win ? t('finalWin') : t('finalLose', { fight: h.fight }), { size: SIZE.body, color: h.win ? C.ok : C.hot });
      // デフォルト記録の煮会は、遊んでいないので数えない
      if (h.turns) label(this, x + 770, y, t('finalTurns', { n: h.turns }), { color: C.mut });
      if (h.relic) {
        art(this, x + 1000, y, `relic_${h.relic}`, 100);
        label(this, x + 1076, y, t(`relic.${h.relic}`), { size: SIZE.body });
      } else label(this, x + 950, y, t('finalNoRelic'), { size: SIZE.body, color: C.dim });
    });

    label(this, W / 2, 780, choose ? t('finalChooseNote') : t('finalNote', { n: codex.length }), { ox: 0.5, color: C.mut });
    this.corner();
    // 負けた時は、結果の画面を通らない
    const { result } = session;
    if (result && !result.win) titleNews(this, 830, result.titles);
    const y = 930;
    button(this, { id: 'title', x: W / 2 - 600, y, w: 460, h: 160, text: t('toTitle'), onTap: () => this.back() });
    if (choose) {
      button(this, { id: 'extra', x: W / 2, y, w: 660, h: 160, text: t('toExtra', { stew: stewName(n + 1) }), primary: true, size: SIZE.lead, onTap: () => this.scene.start('Carry') });
      this.confirmButton({
        id: 'end', x: W / 2 + 600, y, w: 460, h: 160, text: t('endHere'), sure: t('endSure'),
        onTap: () => {
          session.endCourse();
          this.redraw();
        },
      });
      return;
    }
    button(this, {
      id: 'again', x: W / 2, y, w: 660, h: 160, text: t('newCourse'), primary: true, size: SIZE.lead,
      onTap: () => {
        session.openCourse();
        this.scene.start('Style');
      },
    });
    button(this, { id: 'relics', x: W / 2 + 600, y, w: 460, h: 160, text: t('codexButton', { n: codex.length }), onTap: codex.length ? () => this.scene.start('Relics', { from: 'Final' }) : null });
  }
}
