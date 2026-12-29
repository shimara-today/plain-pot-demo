import { isExtra } from '../../core/data/extra.ts';
import { carryCount, missingAfterRest, relicsFor } from '../../core/progress.ts';
import { maxHp } from '../../core/style.ts';
import { t } from '../../i18n/index.ts';
import { session } from '../session.ts';
import { C, W, label } from '../theme.ts';
import { button, gearCard, styleBadge } from '../ui/widgets.ts';
import { BaseScene } from './BaseScene.ts';
import { sceneFor } from './flow.ts';

/** 次の煮へ持っていく装備を選ぶ。追い煮へは全部持っていくので、確かめるだけ */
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
    const to = Math.max(1, max - missingAfterRest(course.lost, tune));
    styleBadge(this, W / 2 - 300, 400, course.style, tune);
    label(this, W / 2, 400, from === to ? t('hpOf', { hp: to, max }) : t('carryHp', { from, to }), { ox: 0.5, size: 60 });

    const seen = session.progress.codex.length;
    const y = 560;
    button(this, { id: 'go', x: W / 2, y, w: 660, h: 150, text: t('nextStew', { n: session.stew }), primary: true, size: 52, onTap: () => this.start() });
    if (seen) {
      const text = session.owned.length ? t('relicsButton', { n: course.equipped.length }) : t('codexButton', { n: seen });
      button(this, { id: 'relics', x: W / 2 + 600, y, w: 460, h: 150, text, onTap: () => this.scene.start('Relics', { from: 'Carry' }) });
    }

    if (!n && !extra) return;
    course.chest.forEach((g, i) => {
      const on = this.picked.includes(g.id);
      const full = !on && this.picked.length >= n;
      const tap = extra || full ? null : () => this.toggle(g.id);
      // 追い煮の装備は、全回復してから始まる
      const shown = extra ? { ...g, d: g.max } : g;
      gearCard(this, { tune, style: course.style, stew: session.stew, id: `gear${i}`, i, g: shown, ring: on ? C.ok : undefined, dim: !extra && full, onTap: tap });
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
