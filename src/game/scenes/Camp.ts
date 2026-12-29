import { canRepair, gearFull, repairCost } from '../../core/camp.ts';
import { relicOf } from '../../core/cauldron.ts';
import { recipeOf } from '../../core/data/gear.ts';
import { MAT_IDS, type MatId, type Run } from '../../core/types.ts';
import { t } from '../../i18n/index.ts';
import { session } from '../session.ts';
import { C, PAD, W, label } from '../theme.ts';
import { art } from '../ui/art.ts';
import { Tile } from '../ui/Tile.ts';
import { HpBar, button, effectLines, gearCard, matTokens, panel, relicKind } from '../ui/widgets.ts';
import { BaseScene } from './BaseScene.ts';

export class Camp extends BaseScene {
  private run!: Run;
  /** 小釜に入れた素材（まだ使っていない） */
  private picked: MatId[] = [];

  constructor() {
    super('Camp');
  }

  override create(): void {
    this.run = session.run!;
    this.picked = [];
    super.create();
  }

  protected draw(): void {
    const { run, picked } = this;
    const [a, b] = picked;
    const made = a && b ? recipeOf(a, b) : null;
    const same = !!a && (!b || a === b);
    const canFix = same && picked.length >= repairCost(run);
    const fixable = canFix ? run.gear.filter((g) => canRepair(run, a, g)) : [];
    const swap = !!made && gearFull(run);
    const left = { ...run.mats };
    for (const k of picked) left[k]--;

    const hero = run.heroes[0]!;
    label(this, PAD, 84, t.camp, { display: true, size: 64 });
    label(this, PAD + 210, 86, t.hp(hero.hp, hero.max), { size: 46 });
    new HpBar(this, PAD + 520, 88, 360, hero.hp, hero.max, C.ok);
    if (run.loot.length) {
      label(this, 970, 86, t.loot, { color: C.mut });
      matTokens(this, 1290, 86, run.loot, run.loot.length > 5 ? 38 : 50);
    }
    this.backButton(t.toTitle);

    // 小釜
    panel(this, PAD, 170, 1080, 530);
    label(this, PAD + 40, 216, repairCost(run) === 1 ? t.campRule1 : t.campRule, { color: C.mut });
    [0, 1].forEach((i) => {
      const k = picked[i];
      const slot = new Tile(this, { id: `slot${i}`, x: PAD + 130 + i * 190, y: 356, w: 150, h: 150, color: C.deep, onTap: k ? () => this.unpick(i) : null });
      if (k) slot.add(art(this, 0, 0, `mat_${k}`, 116));
    });
    const x = PAD + 440;
    if (made && !swap) {
      button(this, { id: 'make', x: x + 300, y: 330, w: 600, h: 130, text: t.campMake(t.gear[made]), primary: true, size: 52, onTap: () => this.brew() });
      label(this, x + 300, 426, effectLines(made).join('　'), { ox: 0.5, color: C.mut });
    } else {
      const text = made
        ? t.campReplace(t.gear[made])
        : !a
          ? t.campEmpty
          : canFix
            ? fixable.length
              ? t.campRepair
              : t.campCannotRepair
            : t.campMore;
      label(this, x, 356, text, { size: 44, wrap: 600, color: fixable.length || made ? C.ok : C.ink });
    }
    MAT_IDS.forEach((k, i) => {
      const on = left[k] > 0 && picked.length < 2;
      const tile = new Tile(this, { id: `mat_${k}`, x: PAD + 200 + i * 340, y: 590, w: 310, h: 150, onTap: on ? () => this.pick(k) : null });
      tile.add([art(this, -70, 0, `mat_${k}`, 100), label(this, 20, 0, `×${left[k]}`, { size: 60 })]);
      tile.setAlpha(on ? 1 : 0.45);
    });

    // 大釜の見込みと、次の敵
    const rx = PAD + 1110;
    const rw = W - PAD - rx;
    panel(this, rx, 170, rw, 330, C.deep);
    label(this, rx + 36, 216, picked.length ? t.forecastAfter : t.forecast, { color: C.mut });
    const f = relicOf(left);
    if (f) {
      const [name, text] = t.relic[f.id];
      art(this, rx + 90, 308, `relic_${f.id}`, 110);
      relicKind(this, rx + 170, 276, f.series, f.rank, C.hot);
      label(this, rx + 170, 334, name, { size: 50 });
      label(this, rx + 36, 432, text, { wrap: rw - 60 }).setLineSpacing(-10);
    } else label(this, rx + rw / 2, 340, t.forecastNone, { ox: 0.5, size: 46 });

    panel(this, rx, 520, rw, 180);
    label(this, rx + 36, 610, t.next, { color: C.mut });
    const next = run.path[run.fight]!;
    next.forEach((k, i) => {
      const w = (rw - 200) / next.length;
      const cx = rx + 190 + w * (i + 0.5);
      art(this, cx, 582, `enemy_${k}`, 84);
      label(this, cx, 660, t.enemy[k], { ox: 0.5 });
    });

    // 装備
    for (let i = 0; i < 6; i++) {
      const g = run.gear[i] ?? null;
      const fix = !!g && fixable.includes(g);
      const tap = !g ? null : fix ? () => this.fix(g.id) : swap ? () => this.brew(g.id) : null;
      gearCard(this, { id: `gear${i}`, i, g, ring: tap ? C.ok : undefined, dim: !!picked.length && !tap && (canFix || swap), onTap: tap });
    }
    button(this, { id: 'leave', x: W - 164, y: 1080 - 24 - 165, w: 248, h: 330, text: t.leave, primary: true, size: 48, onTap: () => this.leave() });
  }

  protected override mark(): string {
    return `${this.run.fight}-${this.run.stats.repair}-${this.run.stats.craft}-${this.picked.join('+')}`;
  }

  private pick(k: MatId): void {
    this.picked.push(k);
    this.redraw();
  }

  private unpick(i: number): void {
    this.picked.splice(i, 1);
    this.redraw();
  }

  private fix(gearId: number): void {
    session.act({ type: 'repair', mat: this.picked[0]!, gearId });
    this.picked = [];
    this.redraw();
  }

  private brew(replaceId?: number): void {
    const [a, b] = this.picked as [MatId, MatId];
    session.act({ type: 'craft', a, b, replaceId });
    this.picked = [];
    this.redraw();
  }

  private leave(): void {
    session.act({ type: 'leaveCamp' });
    this.scene.start('Battle');
  }
}
