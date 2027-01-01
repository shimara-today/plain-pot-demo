import { STEWS } from '../../core/data/extra.ts';
import { canExtend, courseDone } from '../../core/progress.ts';
import { t } from '../../i18n/index.ts';
import { session } from '../session.ts';
import { C, W, label, SIZE } from '../theme.ts';
import { button, stewName } from '../ui/widgets.ts';
import type { Backdrop } from '../ui/backdrop.ts';
import { BaseScene } from './BaseScene.ts';
import { sceneFor } from './flow.ts';

export class Title extends BaseScene {
  constructor() {
    super('Title');
  }

  protected override back(): void {}

  protected override backdrop(): Backdrop {
    return 'forest';
  }

  protected draw(): void {
    const { run, progress, course } = session;
    label(this, W / 2, 200, t('title'), { display: true, size: SIZE.logo, ox: 0.5 });
    if (progress.plays) label(this, W / 2, 328, t('record', { plays: progress.plays, wins: progress.wins }), { ox: 0.5, color: C.mut });
    if (progress.best > STEWS) label(this, W / 2, 380, t('bestRecord', { n: stewName(progress.best) }), { ox: 0.5, color: C.ok });

    if (course.custom) label(this, W - 40, 60, t('custom'), { ox: 1, size: SIZE.body, color: C.mut });

    const openStyle = () => {
      session.openCourse();
      this.scene.start('Style');
    };
    const at = { y: 510, w: 540, h: 180, size: SIZE.body };
    const left = { ...at, id: 'resume', x: W / 2 - 290, primary: true };
    const right = { ...at, id: 'restart', x: W / 2 + 290 };
    const restart = () =>
      this.confirmButton({
        ...right, text: t('restart'), sure: t('restartSure'),
        onTap: () => {
          session.restart();
          this.scene.start('Style');
        },
      });
    if (courseDone(course)) {
      button(this, { ...left, text: t('toFinal'), onTap: () => this.scene.start('Final') });
      button(this, { ...right, text: t('newCourse'), onTap: openStyle });
    } else if (run) {
      const text = run.phase === 'pot' ? t('resumePot', { stew: stewName(run.stew) }) : t('resume', { stew: stewName(run.stew), fight: run.phase === 'road' ? run.fight + 1 : run.fight });
      button(this, { ...left, text, onTap: () => this.scene.start(sceneFor(run)) });
      restart();
    } else if (canExtend(course)) {
      button(this, { ...left, text: t('toFinal'), onTap: () => this.scene.start('Final') });
      restart();
    } else if (course.style) {
      button(this, { ...left, text: t('nextStew', { stew: stewName(session.stew) }), onTap: () => this.scene.start('Carry') });
      restart();
    } else {
      button(this, { ...at, id: 'start', x: W / 2, w: 640, text: course.offer.length ? t('styleTitle') : t('start'), primary: true, size: SIZE.lead, onTap: openStyle });
    }

    // 下の段：設定、煮物か図鑑、無限煮会入口
    const row = [
      (x: number, w: number) => button(this, { id: 'settings', x, y: 740, w, h: 140, text: t('settings'), onTap: () => this.openSettings() }),
      ...(session.hasRelics ? [(x: number, w: number) => this.relicsButton({ x, y: 740, w, h: 140 })] : []),
      (x: number, w: number) => button(this, { id: 'records', x, y: 740, w, h: 140, text: t('records'), onTap: () => this.scene.start('Records', { from: 'Title' }) }),
    ];
    const w = row.length > 2 ? 500 : 540;
    row.forEach((put, i) => put(W / 2 + (i - (row.length - 1) / 2) * (w + 40), w));
    if (progress.title) label(this, W / 2, 880, t(`honor.${progress.title}`), { ox: 0.5, color: C.gold });
    if (!session.canSave) label(this, W / 2, 1000, t('noSave'), { ox: 0.5, color: C.hot });
  }
}
