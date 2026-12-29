import { t } from '../../i18n/index.ts';
import { session } from '../session.ts';
import { C, W, label } from '../theme.ts';
import { art } from '../ui/art.ts';
import { button, matRow, panel, relicKind } from '../ui/widgets.ts';
import { BaseScene } from './BaseScene.ts';

export class Result extends BaseScene {
  constructor() {
    super('Result');
  }

  override create(): void {
    session.run = null;
    super.create();
  }

  protected draw(): void {
    const r = session.result!;
    label(this, 60, 84, t('stewOf', { n: r.stew }), { display: true, size: 52, color: C.mut });
    label(this, W / 2, 110, t(r.win ? 'potWin' : 'potLose'), { display: true, size: 90, ox: 0.5, color: r.win ? C.ok : C.hot });
    label(this, W / 2, 216, t(r.win ? 'potWinNote' : 'potLoseNote'), { ox: 0.5, size: 44 });
    matRow(this, W / 2 - 230, 310, r.mats, 80);

    panel(this, W / 2 - 620, 390, 1240, 300, C.deep);
    if (r.relic) {
      const [name, text] = [t(`relic.${r.relic.id}`), t(`relic.${r.relic.id}.about`)];
      art(this, W / 2 - 450, 540, `relic_${r.relic.id}`, 200);
      relicKind(this, W / 2 - 300, 456, r.relic.series, r.relic.rank, C.hot);
      label(this, W / 2 + 580, 456, t(r.firstSeen ? 'relicFirst' : r.isNew ? 'relicNew' : 'relicOwned'), { ox: 1, color: C.mut });
      label(this, W / 2 - 300, 540, name, { display: true, size: 64 });
      label(this, W / 2 - 300, 628, text, { size: 44 });
    } else label(this, W / 2, 540, t('potNothing'), { ox: 0.5, size: 46 });

    label(this, W / 2, 750, t('stats', r.stats), { ox: 0.5, color: C.mut });
    const y = 920;
    button(this, { id: 'title', x: W / 2 - 600, y, w: 460, h: 160, text: t('toTitle'), onTap: () => this.back() });
    if (r.last) button(this, { id: 'final', x: W / 2, y, w: 660, h: 160, text: t('toFinal'), primary: true, size: 60, onTap: () => this.scene.start('Final') });
    else {
      button(this, {
        id: 'again', x: W / 2, y, w: 660, h: 160, text: t('nextStew', { n: r.stew + 1 }), primary: true, size: 52,
        onTap: () => {
          session.begin();
          this.scene.start('Battle');
        },
      });
    }
    const { codex, course } = session.progress;
    const text = session.owned.length ? t('relicsButton', { n: course.equipped.length }) : t('codexButton', { n: codex.length });
    button(this, { id: 'relics', x: W / 2 + 600, y, w: 460, h: 160, text, onTap: codex.length ? () => this.scene.start('Relics', { from: 'Result' }) : null });
  }
}
