import { t } from '../../i18n/index.ts';
import { session } from '../session.ts';
import { C, PAD, W, label } from '../theme.ts';
import { button, panel } from '../ui/widgets.ts';
import { BaseScene } from './BaseScene.ts';
import { sceneFor } from './flow.ts';

export class Title extends BaseScene {
  constructor() {
    super('Title');
  }

  protected override back(): void {}

  protected draw(): void {
    const { run, progress } = session;
    label(this, W / 2, 190, t.title, { display: true, size: 170, ox: 0.5 });
    if (progress.plays) label(this, W / 2, 340, t.record(progress.plays, progress.wins), { ox: 0.5, color: C.mut });

    const begin = () => {
      session.begin();
      this.scene.start('Battle');
    };
    const y = 490;
    if (run) {
      button(this, { id: 'resume', x: W / 2 - 290, y, w: 540, h: 160, text: t.resume(run.fight), primary: true, size: 52, onTap: () => this.scene.start(sceneFor(run)) });
      button(this, { id: 'restart', x: W / 2 + 290, y, w: 540, h: 160, text: t.restart, size: 52, onTap: begin });
    } else {
      button(this, { id: 'start', x: W / 2, y, w: 640, h: 160, text: t.start, primary: true, size: 60, onTap: begin });
    }
    if (progress.owned.length)
      button(this, { id: 'relics', x: W / 2, y: 670, w: 640, h: 130, text: t.relicsButton(progress.equipped.length), onTap: () => this.scene.start('Relics', { from: 'Title' }) });

    panel(this, PAD + 120, 780, W - 2 * PAD - 240, 230, C.deep);
    t.howto.forEach((s, i) => label(this, W / 2, 836 + i * 60, s, { ox: 0.5, color: C.mut }));
    if (!session.canSave) label(this, W / 2, 1044, t.noSave, { ox: 0.5, color: C.hot });
  }
}
