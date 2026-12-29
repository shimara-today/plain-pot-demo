import { canRepair, gearFull, newDurability, repairCost } from '../../core/camp.ts';
import { relicOf } from '../../core/cauldron.ts';
import { recipeOf } from '../../core/data/gear.ts';
import { MAT_IDS, type Gear, type MatId, type Run } from '../../core/types.ts';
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
  /** 編集する装備 */
  private chosen = 0;

  constructor() {
    super('Camp');
  }

  override create(): void {
    this.run = session.run!;
    this.picked = [];
    this.chosen = 0;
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
    const chosen = picked.length ? undefined : run.gear.find((g) => g.id === this.chosen);

    const hero = run.heroes[0]!;
    label(this, PAD, 84, t('camp'), { display: true, size: 64 });
    label(this, PAD + 210, 86, t('hpOf', { hp: hero.hp, max: hero.max }), { size: 46 });
    new HpBar(this, PAD + 520, 88, 180, hero.hp, hero.max, C.ok);
    if (run.loot.length) {
      label(this, 1010, 86, t('loot'), { color: C.mut });
      matTokens(this, 1104, 86, run.loot, run.loot.length > 5 ? 44 : 50);
    }
    this.relicStrip(760, 84, run.relics);
    this.helpButton(1530, 84, () => this.openHelp(this.helpLines()));
    this.backButton(t('toTitle'));

    // 小釜
    panel(this, PAD, 170, 1080, 530);
    [0, 1].forEach((i) => {
      const k = picked[i];
      const slot = new Tile(this, { id: `slot${i}`, x: PAD + 130 + i * 190, y: 345, w: 150, h: 150, color: C.deep, onTap: k ? () => this.unpick(i) : null });
      if (k) slot.add(art(this, 0, 0, `mat_${k}`, 116));
    });
    const x = PAD + 440;
    const about = made && [...effectLines(made, run.tune), t('durabilityMax', { max: newDurability(run, made, true) })].join('　');
    if (chosen) this.drawEditor(x, chosen);
    else if (made && swap) {
      art(this, x + 60, 270, `gear_${made}`, 120);
      label(this, x + 144, 238, t(`gear.${made}`), { size: 50 });
      label(this, x + 144, 304, about!, { color: C.mut });
      label(this, x, 426, t('campReplace'), { size: 44, color: C.ok });
    } else if (made) {
      button(this, { id: 'make', x: x + 300, y: 330, w: 600, h: 130, text: t('campMake', { name: t(`gear.${made}`) }), primary: true, size: 52, onTap: () => this.brew() });
      label(this, x + 300, 436, about!, { ox: 0.5, color: C.mut });
    } else {
      const text = t(!a ? 'campEmpty' : !canFix ? 'campMore' : fixable.length ? 'campRepair' : 'campCannotRepair');
      label(this, x, 345, text, { size: 44, wrap: 600, color: fixable.length ? C.ok : C.ink });
    }
    MAT_IDS.forEach((k, i) => {
      // 素材1つで直せる時は、同じ素材をもう1つ入れても意味がない
      const spare = repairCost(run) === 1 && picked[0] === k;
      const on = left[k] > 0 && picked.length < 2 && !spare;
      const tile = new Tile(this, { id: `mat_${k}`, x: PAD + 200 + i * 340, y: 590, w: 310, h: 150, onTap: on ? () => this.pick(k) : null });
      tile.add([art(this, -70, 0, `mat_${k}`, 100), label(this, 20, 0, `×${left[k]}`, { size: 60 })]);
      tile.setAlpha(on ? 1 : 0.45);
    });

    // 大釜の見込みと、次の敵
    const rx = PAD + 1110;
    const rw = W - PAD - rx;
    panel(this, rx, 170, rw, 330, C.deep);
    label(this, rx + 36, 216, t(picked.length ? 'forecastAfter' : 'forecast'), { color: C.mut });
    const f = relicOf(left, run.tune);
    if (f) {
      const [name, text] = [t(`relic.${f.id}`), t(`relic.${f.id}.about`)];
      art(this, rx + 90, 308, `relic_${f.id}`, 110);
      relicKind(this, rx + 170, 276, f.series, f.rank, C.hot);
      label(this, rx + 170, 334, name, { size: 50 });
      label(this, rx + 36, 432, text, { wrap: rw - 60 }).setLineSpacing(-10);
    } else label(this, rx + rw / 2, 340, t('forecastNone'), { ox: 0.5, size: 46 });

    panel(this, rx, 520, rw, 180);
    label(this, rx + 36, 580, t('nextFoe'), { color: C.mut });
    label(this, rx + 36, 640, t('fightOf', { n: run.fight + 1, all: run.path.length }), { color: C.mut });
    const next = run.path[run.fight]!;
    next.forEach((k, i) => {
      const w = (rw - 230) / next.length;
      const cx = rx + 220 + w * (i + 0.5);
      art(this, cx, 582, `enemy_${k}`, 84);
      label(this, cx, 660, t(`enemy.${k}`), { ox: 0.5 });
    });

    // 装備
    for (let i = 0; i < 6; i++) {
      const g = run.gear[i] ?? null;
      const fix = !!g && fixable.includes(g);
      const tap = !g ? null : fix ? () => this.fix(g.id) : swap ? () => this.brew(g.id) : picked.length ? null : () => this.choose(g.id);
      gearCard(this, { tune: run.tune, id: `gear${i}`, i, g, ring: g && g === chosen ? C.hot : tap && picked.length ? C.ok : undefined, dim: !!picked.length && !tap && (canFix || swap), onTap: tap });
    }
    button(this, { id: 'leave', x: W - 164, y: 1080 - 24 - 165, w: 248, h: 330, text: t('leave'), primary: true, size: 48, onTap: () => this.leave() });
  }

  private helpLines(): string[] {
    const n = repairCost(this.run);
    const bonus = this.run.tune.repairBonus;
    const first = t(n > 1 ? 'help.camp.repairSame' : 'help.camp.repairOne', { n }) + (bonus ? t('help.camp.bonus', { n: bonus }) : '');
    return [first, t('help.camp.craft'), t('help.camp.edit'), t('help.camp.keep')];
  }

  /** 選んだ装備の効果と、並べ替え、捨てる */
  private drawEditor(x: number, g: Gear): void {
    const { run } = this;
    const i = run.gear.indexOf(g);
    label(this, x, 222, t(`gear.${g.k}`), { size: 50 });
    label(this, x, 288, [...effectLines(g.k, run.tune), g.d <= 0 ? t('broken') : g.d === g.max ? t('durabilityMax', { max: g.max }) : t('durabilityOf', { d: g.d, max: g.max })].join('　'), { color: C.mut });
    const move = (by: -1 | 1) => () => {
      session.act({ type: 'moveGear', gearId: g.id, by });
      this.disarm();
      this.redraw();
    };
    const b = { y: 410, w: 186, h: 130 };
    button(this, { ...b, id: 'left', x: x + 93, text: t('left'), onTap: i > 0 ? move(-1) : null });
    button(this, { ...b, id: 'right', x: x + 297, text: t('right'), onTap: i < run.gear.length - 1 ? move(1) : null });
    this.confirmButton({
      ...b, id: 'discard', x: x + 501, text: t('discard'), sure: t('discardSure'),
      onTap: () => {
        session.act({ type: 'discard', gearId: g.id });
        this.choose(0);
      },
    });
  }

  protected override mark(): string {
    const { fight, stats, gear } = this.run;
    const at = gear.findIndex((g) => g.id === this.chosen);
    return `${fight}-${stats.repair}-${stats.craft}-${this.picked.join('+')}${at < 0 ? '' : `@${at}/${gear.length}`}`;
  }

  /** もう一度押すと、選ぶのをやめる */
  private choose(id: number): void {
    this.chosen = id === this.chosen ? 0 : id;
    this.disarm();
    this.redraw();
  }

  private pick(k: MatId): void {
    this.chosen = 0;
    this.disarm();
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
