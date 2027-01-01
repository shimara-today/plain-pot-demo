import { t, tr } from '../../i18n/index.ts';
import { audio } from '../audio.ts';
import { session } from '../session.ts';
import { C, W, label, SIZE } from '../theme.ts';
import { rich } from '../ui/rich.ts';
import { art } from '../ui/art.ts';
import { button, matRow, panel, relicAbout, relicKind, stewName, titleNews } from '../ui/widgets.ts';
import { BaseScene } from './BaseScene.ts';

export class Result extends BaseScene {
  constructor() {
    super('Result');
  }

  override create(): void {
    if (session.result!.titles.length) audio.play('sfx_title');
    super.create();
  }

  protected draw(): void {
    const r = session.result!;
    label(this, 60, 84, stewName(r.stew), { display: true, size: SIZE.body, color: C.mut });
    label(this, W / 2, 110, t(r.win ? 'potWin' : 'potLose'), { display: true, size: SIZE.top, ox: 0.5, color: r.win ? C.ok : C.hot });
    label(this, W / 2, 216, t(r.win ? 'potWinNote' : 'potLoseNote'), { ox: 0.5, size: SIZE.body });
    matRow(this, W / 2 - 230, 310, r.mats, 80);

    panel(this, W / 2 - 620, 390, 1240, 300, C.deep);
    if (r.relic) {
      const [name, text] = [t(`relic.${r.relic.id}`), relicAbout(r.relic.id)];
      art(this, W / 2 - 450, 540, `relic_${r.relic.id}`, 200);
      relicKind(this, W / 2 - 300, 456, r.relic.series, r.relic.rank, C.gold);
      label(this, W / 2 + 580, 456, r.firstSeen ? t('relicFirst') : r.isNew ? t('relicNew') : t('relicStacked', { n: r.count }), { ox: 1, color: C.mut });
      label(this, W / 2 - 300, 540, name, { display: true, size: SIZE.lead });
      rich(this, W / 2 - 300, 628, text, { size: SIZE.body });
    } else label(this, W / 2, 540, t('potNothing'), { ox: 0.5, size: SIZE.body });

    label(this, W / 2, 740, t('stats', r.stats), { ox: 0.5, color: C.mut });
    if (r.bonusHp) rich(this, W / 2, 806, tr('hpUp', { n: r.bonusHp }), { ox: 0.5, color: C.ok });
    titleNews(this, 806 + (r.bonusHp ? 54 : 0), r.titles);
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
