import { isExtra } from '../../core/data/extra.ts';
import { activeStyle, carryCount } from '../../core/progress.ts';
import { t } from '../../i18n/index.ts';
import { session } from '../session.ts';
import { C, W, label, SIZE } from '../theme.ts';
import { button, cardX, gearCard, stewName, styleBadge } from '../ui/widgets.ts';
import type { Backdrop } from '../ui/backdrop.ts';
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

  protected override backdrop(): Backdrop {
    return 'camp';
  }

  protected draw(): void {
    const { course, tune } = session;
    const n = carryCount(course, tune);
    const extra = isExtra(session.stew);
    const title = t(extra ? 'carryAll' : n ? 'carryTitle' : 'carryNothing');
    // 選ぶ時は、題と数を1行にする
    const head = !extra && n ? t('join.items', { a: title, b: t('carryCount', { k: this.picked.length, n }) }) : title;
    label(this, W / 2, 130, head, { display: true, size: SIZE.head, ox: 0.5 });
    this.corner();
    if (extra || n) label(this, W / 2, 250, t(extra ? 'carryAllNote' : 'carry.note'), { ox: 0.5, color: C.mut });
    const next = session.preview();
    const { hp: to, max } = next.heroes[0]!;
    const from = Math.max(0, max - course.lost);
    // 初期煮物の印と体力を、まとめて中央に置く
    const hp = label(this, W / 2, 400, from === to ? t('hpOf', { hp: to, max }) : t('carryHp', { from, to }), { ox: 0.5, size: SIZE.lead });
    const style = activeStyle(course);
    if (style) {
      hp.setX(W / 2 + 48);
      styleBadge(this, hp.x - hp.width / 2 - 60, 400, style, tune);
    }

    const y = 560;
    button(this, { id: 'go', x: W / 2, y, w: 660, h: 150, text: t('nextStew', { stew: stewName(session.stew) }), primary: true, size: SIZE.body, onTap: () => this.start(extra) });
    if (session.hasRelics) this.relicsButton({ x: W / 2 + 600, y, w: 460, h: 150 });

    if (!n && !extra) return;
    // 無限煮会は、始まった時の装備（全回復、補充、ごった煮の分を含む）を見せる
    const gear = extra ? next.gear : course.chest;
    // 札は、枚数に合わせて中央に寄せる
    const shift = W / 2 - (cardX(0) + cardX(gear.length - 1)) / 2;
    gear.forEach((g, i) => {
      const on = this.picked.includes(g.id);
      const full = !on && this.picked.length >= n;
      const tap = extra || full ? null : () => this.toggle(g.id);
      gearCard(this, { tune, style: activeStyle(course), stew: session.stew, id: `gear${i}`, i, g, ring: on ? C.ok : undefined, dim: !extra && full, onTap: tap }).x += shift;
    });
  }

  protected override mark(): string {
    return this.picked.join('+');
  }

  private toggle(id: number): void {
    this.picked = this.picked.includes(id) ? this.picked.filter((x) => x !== id) : [...this.picked, id];
    this.redraw();
  }

  private start(extra: boolean): void {
    // 初めて無限煮会へ入る時は、新しい要素の説明を挟む
    if (extra && !session.progress.toldExtra)
      return this.openExtraGuide(() => {
        session.readExtra();
        this.start(extra);
      });
    session.begin(this.picked);
    this.scene.start(sceneFor(session.run!));
  }
}
