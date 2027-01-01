import { afterReforge, canMix, canRepair, crafted, gearFull, afterMix, reforgeOf, releaseHeal, repairBonus, repairCost } from '../../core/camp.ts';
import { potMats, relicOf } from '../../core/cauldron.ts';
import { isExtra } from '../../core/data/extra.ts';
import { recipeOf, type ForgedGearId, type GearId } from '../../core/data/gear.ts';
import { slotsOf, statsOf } from '../../core/style.ts';
import { MAT_IDS, type Action, type Gear, type MatId, type Run } from '../../core/types.ts';
import { t } from '../../i18n/index.ts';
import { session } from '../session.ts';
import { C, PAD, W, label } from '../theme.ts';
import { art } from '../ui/art.ts';
import { Tile } from '../ui/Tile.ts';
import { HpBar, button, gearAbout, gearCard, matArt, matTokens, panel, plusLine, relicAbout, relicKind, styleBadge } from '../ui/widgets.ts';
import { BaseScene } from './BaseScene.ts';
import { sceneFor } from './flow.ts';

/** 小釜に入れた素材1つ */
interface Picked {
  mat: MatId;
  fine: boolean;
}

export class Camp extends BaseScene {
  private run!: Run;
  /** 小釜に入れた素材（まだ使っていない） */
  private picked: Picked[] = [];
  /** 編集する装備 */
  private chosen = 0;
  /** 合成や混ぜ鍛錬の見本を出している装備 */
  private forging = 0;
  /** 直前の鍛錬が上出来だった時の一言 */
  private note = '';

  constructor() {
    super('Camp');
  }

  override create(): void {
    this.run = session.run!;
    this.picked = [];
    this.chosen = 0;
    this.forging = 0;
    this.note = '';
    super.create();
  }

  protected draw(): void {
    const { run, picked } = this;
    const [a, b] = picked;
    const extra = isExtra(run.stew);
    const made = a && b ? recipeOf(a.mat, b.mat) : null;
    const same = !!a && (!b || a.mat === b.mat);
    const ready = same && picked.length >= repairCost(run);
    const fixable = ready ? run.gear.filter((g) => canRepair(run, a.mat, g)) : [];
    const forgeable = ready ? run.gear.filter((g) => reforgeOf(run, a.mat, g)) : [];
    const mixable = made ? run.gear.filter((g) => canMix(run, a!.mat, b!.mat, g)) : [];
    const swap = !!made && gearFull(run);
    const forging = run.gear.find((g) => g.id === this.forging && (forgeable.includes(g) || (made && extra)));
    const chosen = picked.length ? undefined : run.gear.find((g) => g.id === this.chosen);

    const hero = run.heroes[0]!;
    label(this, PAD, 84, t('camp'), { display: true, size: 64 });
    label(this, PAD + 210, 86, t('hpOf', { hp: hero.hp, max: hero.max }), { size: 46 });
    new HpBar(this, PAD + 520, 88, 100, hero.hp, hero.max, C.ok);
    styleBadge(this, PAD + 670, 84, run.style, run.tune);
    // 追い煮は素材が多いので、獲得した数は素材の札に出す
    if (run.loot.length && !extra) {
      label(this, 1010, 86, t('loot'), { color: C.mut });
      matTokens(this, 1104, 86, run.loot, run.loot.length > 5 ? 44 : 50);
    }
    this.relicStrip(760, 84, run.relics, extra);
    this.helpButton(1530, 84, () => this.openHelp(this.helpLines(), false, { tune: run.tune, style: run.style }));
    this.backButton(t('toTitle'));

    // 小釜
    panel(this, PAD, 170, 1080, 530);
    [0, 1].forEach((i) => {
      const p = picked[i];
      const slot = new Tile(this, { id: `slot${i}`, x: PAD + 130 + i * 190, y: 345, w: 150, h: 150, color: C.deep, onTap: p ? () => this.unpick(i) : null });
      if (p) slot.add(matArt(this, 0, 0, p.mat, 116, p.fine));
    });
    const x = PAD + 440;
    if (chosen) this.drawEditor(x, chosen);
    else if (forging && made) this.drawChoice(x, forging, mixable.includes(forging), swap);
    else if (forging) this.drawForge(x, forging, reforgeOf(run, a!.mat, forging)!);
    else if (made) this.drawMake(x, made, swap, mixable.length > 0);
    else {
      const usable = fixable.length || forgeable.length;
      const text = t(!a ? 'campEmpty' : !ready ? 'campMore' : usable ? 'campRepair' : 'campCannotRepair');
      label(this, x, 345, text, { size: 44, wrap: 620, color: usable ? C.ok : C.ink });
      if (this.note) label(this, x, 460, this.note, { size: 44, color: C.ok });
    }
    this.drawMats(extra);
    this.drawForecast();

    // 装備
    for (let i = 0; i < slotsOf(run.tune, run.style); i++) {
      const g = run.gear[i] ?? null;
      const fix = !!g && fixable.includes(g);
      const forge = !!g && forgeable.includes(g);
      const mix = !!g && mixable.includes(g);
      const tap = !g
        ? null
        : fix
          ? () => this.fix(g.id)
          : forge || mix || (extra && swap)
            ? () => this.preview(g.id)
            : swap
              ? () => this.brew(g.id)
              : picked.length
                ? null
                : () => this.choose(g.id);
      const ring = g && (g === chosen || g === forging) ? C.hot : forge ? C.block : tap && picked.length ? C.ok : undefined;
      gearCard(this, { tune: run.tune, style: run.style, stew: run.stew, id: `gear${i}`, i, g, ring, tag: forge ? t('reforgeButton') : undefined, dim: !!picked.length && !tap && (ready || swap), onTap: tap });
    }
    const leave = run.road.length ? t('toRoad') : t('leave');
    button(this, { id: 'leave', x: W - 164, y: 1080 - 24 - 165, w: 248, h: 330, text: leave, primary: true, size: 48, onTap: () => this.leave() });
  }

  /** 素材の札。追い煮では、上質な素材の札も並ぶ */
  private drawMats(extra: boolean): void {
    const { run, picked } = this;
    const list = MAT_IDS.map((k) => ({ k, fine: false }));
    if (extra) list.push(...MAT_IDS.map((k) => ({ k, fine: true })));
    list.forEach(({ k, fine }, i) => {
      const have = (fine ? run.fine : run.mats)[k];
      const left = have - picked.filter((p) => p.mat === k && p.fine === fine).length;
      // 素材1つで鍛錬できる時は、同じ素材をもう1つ入れても意味がない
      const spare = repairCost(run) === 1 && picked[0]?.mat === k;
      const on = left > 0 && picked.length < 2 && !spare;
      const id = fine ? `fine_${k}` : `mat_${k}`;
      const onTap = on ? () => this.pick({ mat: k, fine }) : null;
      const tile = new Tile(this, extra
        ? { id, x: PAD + 100 + i * 176, y: 612, w: 164, h: 150, onTap }
        : { id, x: PAD + 200 + i * 340, y: 590, w: 310, h: 150, onTap });
      if (extra) {
        const gained = (fine ? run.lootFine : run.loot).filter((m) => m === k).length;
        tile.add([matArt(this, 0, -30, k, 76, fine), label(this, 0, 44, t('times', { n: left }), { ox: 0.5, size: 48 })]);
        if (gained) tile.add(label(this, 76, -54, `+${gained}`, { ox: 1, color: C.ok }));
      } else tile.add([matArt(this, -70, 0, k, 100), label(this, 20, 0, t('times', { n: left }), { size: 60 })]);
      tile.setAlpha(on ? 1 : 0.45);
    });
  }

  private about(g: Gear, durability: string): string {
    const { run } = this;
    return [gearAbout(statsOf(run.tune, run.style, run.stew, g), durability), plusLine(g.plus)].filter(Boolean).join('\n');
  }

  /** 素材2つでできる装備 */
  private drawMake(x: number, made: GearId, swap: boolean, mixing: boolean): void {
    const { run } = this;
    const [a, b] = this.picked as [Picked, Picked];
    const g = crafted(run, made, a.mat, b.mat, a.fine, b.fine);
    const about = this.about(g, t('durabilityMax', { max: g.max }));
    if (swap) {
      art(this, x + 60, 270, `gear_${made}`, 120);
      label(this, x + 144, 228, t(`gear.${made}`), { size: 50 });
      label(this, x + 144, 268, about, { color: C.mut, wrap: 500, oy: 0 }).setLineSpacing(-8);
      label(this, x, 430, t('campReplace'), { size: 44, color: C.ok });
      if (mixing) label(this, x, 488, t('campMixHint'), { color: C.ok });
      else if (run.tune.discardHeal) label(this, x, 488, t('swapHeal'), { color: C.mut });
    } else {
      button(this, { id: 'make', x: x + 300, y: 270, w: 600, h: 120, text: t('campMake', { name: t(`gear.${made}`) }), primary: true, size: 52, onTap: () => this.brew() });
      label(this, x + 300, 344, about, { ox: 0.5, color: C.mut, wrap: 640, align: 'center', oy: 0 }).setLineSpacing(-8);
      if (mixing) label(this, x + 300, 490, t('campMixHint'), { ox: 0.5, color: C.ok });
    }
  }

  /** 追い煮で装備を押した時。混ぜて鍛錬するか、入れ替えて作成するかを選ぶ */
  private drawChoice(x: number, g: Gear, mixing: boolean, swap: boolean): void {
    const { run } = this;
    const [a, b] = this.picked as [Picked, Picked];
    label(this, x, 222, t('mixTo', { name: t(`gear.${g.k}`) }), { size: 50 });
    const next = mixing ? afterMix(run, g, a.mat, b.mat, a.fine, b.fine) : null;
    const text = next ? this.about(next, t('durabilityMax', { max: next.max })) : t('mixFull');
    label(this, x, 258, text, { color: C.mut, wrap: 640, oy: 0 }).setLineSpacing(-8);
    const at = { y: 450, h: 120, w: swap ? 300 : 600 };
    button(this, { ...at, id: 'mix', x: swap ? x + 150 : x + 300, text: t('mixButton'), primary: true, onTap: mixing ? () => this.blend(g.id) : null });
    if (swap) button(this, { ...at, id: 'swap', x: x + 466, text: t('swapButton'), size: 40, onTap: () => this.brew(g.id) });
  }

  /** 合成するとどうなるかを見せて、ボタンで決める */
  private drawForge(x: number, g: Gear, to: ForgedGearId): void {
    const { run } = this;
    const next = afterReforge(run, g, to, this.picked[0]!.mat, this.fineCount());
    label(this, x, 222, t('reforgeTo', { from: t(`gear.${g.k}`), to: t(`gear.${to}`) }), { size: 50 });
    label(this, x, 262, this.about(next, t('durabilityMax', { max: next.max })), { color: C.mut, wrap: 640, oy: 0 }).setLineSpacing(-8);
    button(this, { id: 'reforge', x: x + 300, y: 450, w: 600, h: 120, text: t('reforgeButton'), primary: true, size: 52, onTap: () => this.forge(g.id) });
  }

  private helpLines(): string[] {
    const n = repairCost(this.run);
    const bonus = repairBonus(this.run);
    const repair = t(n > 1 ? 'help.camp.repairSame' : 'help.camp.repairOne', { n });
    const first = bonus ? t('join.sentences', { a: repair, b: t('help.camp.bonus', { n: bonus }) }) : repair;
    const release = this.run.tune.discardHeal ? [t('help.camp.release')] : [];
    const extra = isExtra(this.run.stew) ? [t('help.camp.mix'), t('help.camp.fine')] : [];
    return [first, t('help.camp.reforge'), t('help.camp.craft'), ...extra, t('help.camp.edit'), ...release, t('help.camp.keep')];
  }

  /** 選んだ装備の効果と、並べ替え、捨てる */
  private drawEditor(x: number, g: Gear): void {
    const { run } = this;
    const i = run.gear.indexOf(g);
    const name = t(`gear.${g.k}`);
    label(this, x, 222, g.lv ? t('lvName', { name, n: g.lv + 1 }) : name, { size: 50 });
    const heal = releaseHeal(run, g);
    if (heal) label(this, 265, 462, t('releaseHeal', { n: heal }), { ox: 0.5, color: C.ok });
    const left = g.d <= 0 ? t('broken') : g.d === g.max ? t('durabilityMax', { max: g.max }) : t('durabilityOf', { d: g.d, max: g.max });
    label(this, x, 252, this.about(g, left), { color: C.mut, wrap: 640, oy: 0 }).setLineSpacing(-8);
    const move = (by: -1 | 1) => () => this.act({ type: 'moveGear', gearId: g.id, by });
    const b = { y: 450, w: 186, h: 120 };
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

  /** 大釜の見込みと、次の敵 */
  private drawForecast(): void {
    const { run, picked } = this;
    const rx = PAD + 1110;
    const rw = W - PAD - rx;
    panel(this, rx, 170, rw, 330, C.deep);
    label(this, rx + 36, 216, t(picked.length ? 'forecastAfter' : 'forecast'), { color: C.mut });
    // 小釜に入れた分を引いた残りを、勝った時の大釜で数える
    const mats = { ...run.mats };
    const fine = { ...run.fine };
    for (const p of picked) (p.fine ? fine : mats)[p.mat]--;
    const f = relicOf(potMats({ ...run, mats, fine, win: true }), run.tune);
    if (f) {
      art(this, rx + 90, 308, `relic_${f.id}`, 110);
      relicKind(this, rx + 170, 276, f.series, f.rank, C.hot);
      label(this, rx + 170, 334, t(`relic.${f.id}`), { size: 50 });
      label(this, rx + 36, 432, relicAbout(f.id), { wrap: rw - 60 }).setLineSpacing(-10);
    } else label(this, rx + rw / 2, 340, t('forecastNone'), { ox: 0.5, size: 46 });

    panel(this, rx, 520, rw, 180);
    label(this, rx + 36, 580, t(run.road.length ? 'nextRoad' : 'nextFoe'), { color: C.mut });
    label(this, rx + 36, 640, t('fightOf', { n: run.fight + 1, all: run.path.length }), { color: C.mut });
    if (run.road.length) return this.drawRoads(rx + 250, rw - 250);
    const next = run.path[run.fight]!;
    next.forEach((k, i) => {
      const w = (rw - 230) / next.length;
      const cx = rx + 220 + w * (i + 0.5);
      art(this, cx, 582, `enemy_${k}`, 84);
      label(this, cx, 660, t(`enemy.${k}`), { ox: 0.5 });
    });
  }

  /** 次の行き先の下見。上下に1つずつ */
  private drawRoads(x: number, w: number): void {
    this.run.road.forEach((road, i) => {
      const y = 568 + i * 84;
      if ('event' in road) {
        art(this, x + 36, y, `event_${road.event}`, 68);
        label(this, x + 84, y, t(`event.${road.event}`));
        return;
      }
      road.foes.forEach((f, n) => {
        const cx = x + 36 + n * Math.min(150, w / 3);
        art(this, cx, y, `enemy_${f.k}`, 68);
        if (f.strong) label(this, cx + 30, y, t('strong'), { color: C.hot });
      });
    });
  }

  protected override mark(): string {
    const { fight, stats, gear } = this.run;
    const at = gear.findIndex((g) => g.id === this.chosen);
    const forge = gear.findIndex((g) => g.id === this.forging);
    const picked = this.picked.map((p) => `${p.mat}${p.fine ? '*' : ''}`).join('+');
    return `${fight}-${stats.repair + stats.reforge}-${stats.craft}-${picked}${at < 0 ? '' : `@${at}/${gear.length}`}${forge < 0 ? '' : `!${forge}`}`;
  }

  /** もう一度押すと、選ぶのをやめる */
  private choose(id: number): void {
    this.chosen = id === this.chosen ? 0 : id;
    this.note = '';
    this.disarm();
    this.redraw();
  }

  private preview(id: number): void {
    this.forging = id === this.forging ? 0 : id;
    this.redraw();
  }

  private pick(p: Picked): void {
    this.chosen = this.forging = 0;
    this.note = '';
    this.disarm();
    this.picked.push(p);
    this.redraw();
  }

  private unpick(i: number): void {
    this.picked.splice(i, 1);
    this.forging = 0;
    this.redraw();
  }

  private fineCount(): number {
    return this.picked.filter((p) => p.fine).length;
  }

  private fix(gearId: number): void {
    this.use({ type: 'repair', mat: this.picked[0]!.mat, gearId, fine: this.fineCount() });
  }

  private forge(gearId: number): void {
    this.use({ type: 'reforge', mat: this.picked[0]!.mat, gearId, fine: this.fineCount() });
  }

  private blend(gearId: number): void {
    const [a, b] = this.picked as [Picked, Picked];
    this.use({ type: 'mix', a: a.mat, b: b.mat, fineA: a.fine, fineB: b.fine, gearId });
  }

  private brew(replaceId?: number): void {
    const [a, b] = this.picked as [Picked, Picked];
    this.use({ type: 'craft', a: a.mat, b: b.mat, fineA: a.fine, fineB: b.fine, replaceId });
  }

  /** 素材を使う行動。小釜を空にする */
  private use(a: Action): void {
    this.picked = [];
    this.forging = 0;
    this.act(a);
  }

  private act(a: Action): void {
    const events = session.act(a);
    this.note = events?.some((e) => 'great' in e && e.great) ? t('greatNote') : '';
    this.disarm();
    this.redraw();
  }

  private leave(): void {
    session.act({ type: 'leaveCamp' });
    this.scene.start(sceneFor(this.run));
  }
}
