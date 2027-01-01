import { fineCount, potMats, relicOf } from '../../core/cauldron.ts';
import { MAT_IDS, type MatId, type Mats, type Run } from '../../core/types.ts';
import { t, tr } from '../../i18n/index.ts';
import { session } from '../session.ts';
import { C, W, label } from '../theme.ts';
import { art } from '../ui/art.ts';
import { rich } from '../ui/rich.ts';
import { button, panel, joinItems, relicAbout, relicKind, stewName } from '../ui/widgets.ts';
import { BaseScene } from './BaseScene.ts';

/** 煮会の終わりに、大釜へ入れる素材を選ぶ */
export class Pot extends BaseScene {
  private run!: Run;
  private chosen!: Mats;

  constructor() {
    super('Pot');
  }

  override create(): void {
    this.run = session.run!;
    this.chosen = potMats(this.run);
    super.create();
  }

  protected draw(): void {
    const { run, chosen } = this;
    const have = potMats(run);
    label(this, 60, 84, stewName(run.stew), { display: true, size: 52, color: C.mut });
    this.backButton(t('toTitle'));
    label(this, W / 2, 84, t(run.win ? 'potWin' : 'potLose'), { display: true, size: 76, ox: 0.5, color: run.win ? C.ok : C.hot });
    label(this, W / 2, 176, t(run.win ? 'potWinNote' : 'potLoseNote'), { ox: 0.5, size: 44 });
    // ＋−のボタンと大釜の欄の間は狭いので、変わり種の数え方も上の行に続ける
    const note = [t('join.items', { a: t('potTitle'), b: t('pot.rest') }), ...(MAT_IDS.some((k) => fineCount(run.fine, k)) ? [tr('potFine')] : [])];
    rich(this, W / 2, 232, joinItems(note), { ox: 0.5, color: C.mut });

    MAT_IDS.forEach((k, i) => {
      const x = W / 2 + (i - 1) * 520;
      art(this, x - 90, 326, `mat_${k}`, 110);
      label(this, x + 10, 326, `${chosen[k]}/${have[k]}`, { size: 62 });
      const step = { y: 456, w: 180, h: 130, size: 60 };
      button(this, { ...step, id: `minus_${k}`, x: x - 100, text: t('minus'), onTap: chosen[k] > 0 ? () => this.shift(k, -1) : null });
      button(this, { ...step, id: `plus_${k}`, x: x + 100, text: t('plus'), onTap: chosen[k] < have[k] ? () => this.shift(k, 1) : null });
    });

    panel(this, W / 2 - 620, 548, 1240, 290, C.deep);
    const r = relicOf(chosen, run.tune);
    if (r) {
      const { owned } = session.course;
      const { codex } = session.progress;
      art(this, W / 2 - 450, 694, `relic_${r.id}`, 190);
      relicKind(this, W / 2 - 300, 610, r.series, r.rank, C.hot);
      const stacked = owned.includes(r.id) ? t('relicOwned', { n: (session.course.counts[r.id] ?? 1) + 1 }) : t('relicNew');
      label(this, W / 2 + 580, 610, codex.includes(r.id) || session.owned.includes(r.id) ? stacked : t('relicFirst'), { ox: 1, color: C.mut });
      label(this, W / 2 - 300, 694, t(`relic.${r.id}`), { display: true, size: 60 });
      rich(this, W / 2 - 300, 766, relicAbout(r.id), { size: 44 });
      // なぜこの煮物になるのかを残す
      const why = r.series === 'mix' ? t('potWhyMix') : t('potWhy', { mat: t(`mat.${r.series}`) });
      label(this, W / 2 - 300, 814, t('join.items', { a: why, b: t('potWhyCount', { n: r.count, rank: r.rank }) }), { size: 32, color: C.mut });
    } else label(this, W / 2, 694, t('forecastNone'), { ox: 0.5, size: 46 });

    button(this, { id: 'brew', x: W / 2, y: 952, w: 700, h: 160, text: t('potConfirm'), primary: true, size: 64, onTap: () => this.brew() });
  }

  protected override mark(): string {
    return MAT_IDS.map((k) => this.chosen[k]).join('-');
  }

  private shift(k: MatId, by: number): void {
    this.chosen[k] += by;
    this.redraw();
  }

  private brew(): void {
    session.finish(this.chosen);
    this.scene.start('Result');
  }
}
