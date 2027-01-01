import { STEWS } from '../../core/data/extra.ts';
import { canExtend, courseDone } from '../../core/progress.ts';
import { t } from '../../i18n/index.ts';
import { session } from '../session.ts';
import { C, W, label, SIZE } from '../theme.ts';
import { button, stewName } from '../ui/widgets.ts';
import { BaseScene } from './BaseScene.ts';
import { sceneFor } from './flow.ts';

export class Title extends BaseScene {
  constructor() {
    super('Title');
  }

  protected override back(): void {}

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

    const y = 740;
    const seen = session.hasRelics;
    button(this, { id: 'settings', x: seen ? W / 2 - 290 : W / 2, y, w: 540, h: 140, text: t('settings'), onTap: () => this.scene.start('Settings') });
    if (seen) this.relicsButton({ x: W / 2 + 290, y, w: 540, h: 140 });
    if (!session.canSave) label(this, W / 2, 1000, t('noSave'), { ox: 0.5, color: C.hot });
  }
}
