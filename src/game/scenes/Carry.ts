import { isExtra } from '../../core/data/extra.ts';
import { carryCount, missingAfterRest, relicsFor } from '../../core/progress.ts';
import { maxHp, startHp } from '../../core/style.ts';
import { t } from '../../i18n/index.ts';
import { session } from '../session.ts';
import { C, W, label } from '../theme.ts';
import { button, gearCard, stewName, styleBadge } from '../ui/widgets.ts';
import { BaseScene } from './BaseScene.ts';
import { sceneFor } from './flow.ts';

/** 次の煮会へ持っていく装備を選ぶ。無限煮会へは全部持っていくので、確かめるだけ */
export class Carry extends BaseScene {
  private picked: number[] = [];

  constructor() {
    super('Carry');
  }

  override create(): void {
    session.result = null;
    this.picked = [];
    super.create();
  }

  protected draw(): void {
    const { course, tune } = session;
    const n = carryCount(course, tune);
    const extra = isExtra(session.stew);
    label(this, W / 2, 110, t(extra ? 'carryAll' : n ? 'carryTitle' : 'carryNothing'), { display: true, size: 76, ox: 0.5 });
    this.backButton(t('toTitle'));
    if (extra) label(this, W / 2, 250, t('carryAllNote'), { ox: 0.5, color: C.mut });
    else if (n) {
      label(this, W / 2, 216, t('carryCount', { k: this.picked.length, n }), { ox: 0.5, size: 54, color: C.ok });
      label(this, W / 2, 290, t('carry.note'), { ox: 0.5, color: C.mut });
    }
    const max = maxHp(tune, course.style, relicsFor(course, session.stew));
    const from = Math.max(0, max - course.lost);
    const to = startHp(max, missingAfterRest(course.lost, tune));
    styleBadge(this, W / 2 - 300, 400, course.style, tune);
    label(this, W / 2, 400, from === to ? t('hpOf', { hp: to, max }) : t('carryHp', { from, to }), { ox: 0.5, size: 60 });

    const y = 560;
    button(this, { id: 'go', x: W / 2, y, w: 660, h: 150, text: t('nextStew', { stew: stewName(session.stew) }), primary: true, size: 52, onTap: () => this.start() });
    if (session.progress.codex.length) this.relicsButton({ x: W / 2 + 600, y, w: 460, h: 150 });

    if (!n && !extra) return;
    // 無限煮会は、始まった時の装備（全回復、補充、ごった煮の分を含む）を見せる
    const gear = extra ? session.preview().gear : course.chest;
    gear.forEach((g, i) => {
      const on = this.picked.includes(g.id);
      const full = !on && this.picked.length >= n;
      const tap = extra || full ? null : () => this.toggle(g.id);
      gearCard(this, { tune, style: course.style, stew: session.stew, id: `gear${i}`, i, g, ring: on ? C.ok : undefined, dim: !extra && full, onTap: tap });
    });
  }

  protected override mark(): string {
    return this.picked.join('+');
  }

  private toggle(id: number): void {
    this.picked = this.picked.includes(id) ? this.picked.filter((x) => x !== id) : [...this.picked, id];
    this.redraw();
  }

  private start(): void {
    session.begin(this.picked);
    this.scene.start(sceneFor(session.run!));
  }
}
