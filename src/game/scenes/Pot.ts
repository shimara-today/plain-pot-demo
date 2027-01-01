import { fineCount, potMats, relicOf } from '../../core/cauldron.ts';
import { isExtra } from '../../core/data/extra.ts';
import { wasteBonus, type StewResult } from '../../core/progress.ts';
import { MAT_IDS, type MatId, type Mats, type Run } from '../../core/types.ts';
import { t, tr } from '../../i18n/index.ts';
import { audio } from '../audio.ts';
import type { Fx } from '../fx/Fx.ts';
import { session } from '../session.ts';
import { C, H, W, label, SIZE } from '../theme.ts';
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
    label(this, 60, 84, stewName(run.stew), { display: true, size: SIZE.body, color: C.mut });
    this.corner(() => this.openHelp(this.helpLines()));
    label(this, W / 2, 84, t(run.win ? 'potWin' : 'potLose'), { display: true, size: SIZE.head, ox: 0.5, color: run.win ? C.ok : C.hot });
    label(this, W / 2, 176, t(run.win ? 'potWinNote' : 'potLoseNote'), { ox: 0.5, size: SIZE.body });
    // ＋−のボタンと大釜の欄の間は狭いので、変わり種の数え方も上の行に続ける
    const note = [t('join.items', { a: t('potTitle'), b: t('pot.rest', { n: run.tune.wasteHp }) }), ...(MAT_IDS.some((k) => fineCount(run.fine, k)) ? [tr('potFine')] : [])];
    rich(this, W / 2, 232, joinItems(note), { ox: 0.5, color: C.mut });

    MAT_IDS.forEach((k, i) => {
      const x = W / 2 + (i - 1) * 520;
      art(this, x - 90, 326, `mat_${k}`, 110);
      label(this, x + 10, 326, `${chosen[k]}/${have[k]}`, { size: SIZE.lead });
      const step = { y: 456, w: 180, h: 130, size: SIZE.lead };
      button(this, { ...step, id: `minus_${k}`, x: x - 100, text: t('minus'), onTap: chosen[k] > 0 ? () => this.shift(k, -1) : null });
      button(this, { ...step, id: `plus_${k}`, x: x + 100, text: t('plus'), onTap: chosen[k] < have[k] ? () => this.shift(k, 1) : null });
    });

    panel(this, W / 2 - 620, 546, 1240, 304);
    const r = relicOf(chosen, run.tune);
    if (r) {
      const { owned } = session.course;
      const { codex } = session.progress;
      art(this, W / 2 - 450, 694, `relic_${r.id}`, 190);
      relicKind(this, W / 2 - 300, 596, r.series, r.rank, C.gold);
      const stacked = owned.includes(r.id) ? t('relicOwned', { n: (session.course.counts[r.id] ?? 1) + 1 }) : t('relicNew');
      label(this, W / 2 + 580, 596, codex.includes(r.id) || session.owned.includes(r.id) ? stacked : t('relicFirst'), { ox: 1, color: C.mut });
      label(this, W / 2 - 300, 672, t(`relic.${r.id}`), { display: true, size: SIZE.lead });
      rich(this, W / 2 - 300, 748, relicAbout(r.id), { size: SIZE.body });
    } else label(this, W / 2, 694, t('forecastNone'), { ox: 0.5, size: SIZE.body });

    const up = wasteBonus(run, chosen);
    if (up) rich(this, W / 2 + 400, 952, tr('hpUp', { n: up }), { size: SIZE.body, color: C.ok });
    button(this, { id: 'brew', x: W / 2, y: 952, w: 700, h: 160, text: t('potConfirm'), primary: true, size: SIZE.lead, onTap: () => this.brew() });
  }

  protected override mark(): string {
    return MAT_IDS.map((k) => this.chosen[k]).join('-');
  }

  private helpLines(): string[] {
    const { rank2, rank3, wasteHp } = this.run.tune;
    return [tr('help.pot.series'), tr('help.pot.rank', { a: rank2, b: rank3 }), tr('help.pot.rest', { n: wasteHp }), ...(isExtra(this.run.stew) ? [tr('help.pot.fine')] : [])];
  }

  private shift(k: MatId, by: number): void {
    this.chosen[k] += by;
    this.redraw();
  }

  /** 大釜では曲を止めて、煮込む音を聞かせる */
  protected override music(): null {
    return null;
  }

  /** 素材が大釜に入り、煮物が出る。煮物が出る時刻は、音の鐘（0.85秒）に合わせる */
  private async showBrew(fx: Fx, mats: Mats, { relic, firstSeen }: StewResult): Promise<void> {
    const [x, y] = [W / 2, 700];
    this.add.rectangle(W / 2, H / 2, W, H, C.bg);
    const pot = art(this, x, y, 'icon_pot', 432);
    fx.sound('sfx_brew');
    if (relic) fx.sound('sfx_relic');
    // 多い時は、種類ごとに6つまで見せる
    const all = MAT_IDS.flatMap((k, i) => Array.from({ length: Math.min(6, mats[k]) }, (_, n) => ({ k, x: x + (i - 1) * 520 + (n - 2.5) * 46 })));
    all.forEach((m, i) => {
      const delay = (i / all.length) * 220;
      const o = art(this, m.x, 300 + (i % 2) * 50, `mat_${m.k}`, 110);
      fx.move(o, { x, delay }, 260, 'Linear');
      fx.move(o, { y: y - 150, scale: o.scale * 0.3, angle: 200, delay, onComplete: () => o.destroy() }, 260, 'Back.easeIn');
    });
    await fx.wait(all.length ? 320 : 60);
    fx.move(pot, { angle: { from: -3, to: 3 }, yoyo: true, repeat: -1 }, 60, 'Sine.easeInOut');
    fx.move(pot, { scale: pot.scale * 1.12 }, 480, 'Quad.easeIn');
    fx.steam(x, y - 170, 220, 12, 27);
    await fx.wait(all.length ? 530 : 400);
    if (!relic) return;
    // ★が多いほど、初めての煮物ならさらに、派手にする
    const power = relic.rank + (firstSeen ? 1 : 0);
    fx.quake(0.25 * power, 160);
    fx.burst(x, 320, [C.gold, C.ink, C.hot], 8 + power * 6, { w: 200, h: 200, bit: 30, far: 300 + power * 70, fall: 240, ms: 600 });
    const o = art(this, x, 320, `relic_${relic.id}`, 380).setDepth(20);
    fx.move(o, { y: { from: y - 120, to: 320 }, scale: { from: o.scale * 0.2, to: o.scale } }, 220, 'Back.easeOut');
    await fx.wait(firstSeen ? 500 : 350);
  }

  private brew(): void {
    const { chosen } = this;
    session.finish(chosen);
    const result = session.result!;
    void this.animate((fx) => this.showBrew(fx, chosen, result)).then(() => {
      if (result.titles.length) audio.after('sfx_title');
      this.scene.start('Result');
    });
  }
}
