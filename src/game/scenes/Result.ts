import { t, tr } from '../../i18n/index.ts';
import { session } from '../session.ts';
import { C, W, label, SIZE } from '../theme.ts';
import { rich } from '../ui/rich.ts';
import { art } from '../ui/art.ts';
import { button, matRow, panel, relicAbout, relicKind, stewName, titleNews } from '../ui/widgets.ts';
import type { Backdrop } from '../ui/backdrop.ts';
import { BaseScene } from './BaseScene.ts';

export class Result extends BaseScene {
  constructor() {
    super('Result');
  }

  protected override backdrop(): Backdrop {
    return 'wall';
  }

  protected draw(): void {
    const r = session.result!;
    label(this, 60, 84, stewName(r.stew), { display: true, size: SIZE.body, color: C.mut });
    label(this, W / 2, 110, t(r.win ? 'potWin' : 'potLose'), { display: true, size: SIZE.top, ox: 0.5, color: r.win ? C.ok : C.hot });
    if (!r.win) label(this, W / 2, 216, t('potLoseNote'), { ox: 0.5, size: SIZE.body });
    // 勝った時は、題の下の1行がない分、詰める
    const up = r.win ? 50 : 0;
    matRow(this, W / 2 - 230, 310 - up, r.mats, 80);

    panel(this, W / 2 - 620, 390 - up, 1240, 300, C.deep);
    if (r.relic) {
      const [name, text] = [t(`relic.${r.relic.id}`), relicAbout(r.relic.id)];
      art(this, W / 2 - 450, 540 - up, `relic_${r.relic.id}`, 200);
      relicKind(this, W / 2 - 300, 456 - up, r.relic.series, r.relic.rank, C.gold);
      label(this, W / 2 + 580, 456 - up, r.firstSeen ? t('relicFirst') : r.isNew ? t('relicNew') : t('relicStacked', { n: r.count }), { ox: 1, color: C.mut });
      label(this, W / 2 - 300, 540 - up, name, { display: true, size: SIZE.lead });
      rich(this, W / 2 - 300, 628 - up, text, { size: SIZE.body });
    } else label(this, W / 2, 540 - up, t('potNothing'), { ox: 0.5, size: SIZE.body });

    label(this, W / 2, 740 - up, t('stats', r.stats), { ox: 0.5, color: C.mut });
    if (r.bonusHp) rich(this, W / 2, 806 - up, tr('hpUp', { n: r.bonusHp }), { ox: 0.5, color: C.ok });
    titleNews(this, 806 - up + (r.bonusHp ? 54 : 0), r.titles);
    const y = 930;
    this.corner();
    button(this, { id: 'title', x: W / 2 - 600, y, w: 460, h: 160, text: t('toTitle'), onTap: () => this.back() });
    if (r.last) button(this, { id: 'final', x: W / 2, y, w: 660, h: 160, text: t('toFinal'), primary: true, size: SIZE.lead, onTap: () => this.scene.start('Final') });
    else {
      button(this, {
        id: 'again', x: W / 2, y, w: 660, h: 160, text: t('nextStew', { stew: stewName(r.stew + 1) }), primary: true, size: SIZE.body,
        onTap: () => this.scene.start('Carry'),
      });
    }
    this.relicsButton({ x: W / 2 + 600, y, w: 460, h: 160 });
  }
}
