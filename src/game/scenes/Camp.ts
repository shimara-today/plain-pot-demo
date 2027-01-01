import { afterMix, afterReforge, afterRepair, brewPlus, canDrink, canMix, canRepair, canStuff, crafted, gearFull, haveMat, reforgeOf, pay, releaseHeal, repairBonus, repairCost, traitPlus } from '../../core/camp.ts';
import { fineCount, potMats, relicOf } from '../../core/cauldron.ts';
import { isExtra } from '../../core/data/extra.ts';
import { recipeOf } from '../../core/data/gear.ts';
import { slotsOf, statsOf } from '../../core/style.ts';
import { MAT_IDS, TRAIT_IDS, type Action, type Gear, type MatId, type Run, type TraitId } from '../../core/types.ts';
import { t, tr } from '../../i18n/index.ts';
import { session } from '../session.ts';
import { C, PAD, W, label, SIZE } from '../theme.ts';
import { art } from '../ui/art.ts';
import { rich } from '../ui/rich.ts';
import { Tile } from '../ui/Tile.ts';
import { HpBar, brewAbout, button, gearTitle, gearAbout, gearCard, joinItems, matArt, matName, matTokens, panel, plusLine, relicAbout, relicKind, styleBadge } from '../ui/widgets.ts';
import { BaseScene } from './BaseScene.ts';
import { sceneFor } from './flow.ts';

/** 小釜に入れた素材1つ */
interface Picked {
  mat: MatId;
  trait?: TraitId;
}

/** 選んだ装備にできること。action がなければ、できない理由だけを出す */
interface Choice {
  id: string;
  text: string;
  about: string;
  action?: Action;
}

/** 釜の右側の、文とボタンの左端 */
const X = PAD + 210;
const WIDE = 840;

/** 小釜。素材と装備は選ぶだけで、消費するのは必ずボタンを押した時 */
export class Camp extends BaseScene {
  private run!: Run;
  /** 小釜に入れた素材（まだ使っていない） */
  private picked: Picked[] = [];
  /** 選んだ装備 */
  private chosen = 0;
  /** 装備を入れようとしている壺 */
  private stuffing = 0;
  /** 直前にしたことの結果 */
  private note = '';

  constructor() {
    super('Camp');
  }

  override create(): void {
    this.run = session.run!;
    this.picked = [];
    this.chosen = this.stuffing = 0;
    this.note = [...this.run.foundRelics.map((id) => t('foundRelic', { name: t(`relic.${id}`) })), ...(this.run.gotJar ? [t('gotJar')] : [])].join('\n');
    super.create();
  }

  protected draw(): void {
    const { run, picked } = this;
    const extra = isExtra(run.stew);
    const chosen = run.gear.find((g) => g.id === this.chosen);

    const hero = run.heroes[0]!;
    label(this, PAD, 84, t('camp'), { display: true, size: SIZE.lead });
    label(this, PAD + 210, 86, t('hpOf', { hp: hero.hp, max: hero.max }), { size: SIZE.body });
    new HpBar(this, PAD + 520, 88, 100, hero.hp, hero.max, C.ok);
    styleBadge(this, PAD + 670, 84, run.style, run.tune);
    // 無限煮会は煮物が多いので、獲得した数は素材の札に出す
    if (run.loot.length && !extra) {
      label(this, 1010, 86, t('loot'), { color: C.mut });
      matTokens(this, 1104, 86, run.loot, run.loot.length > 5 ? 44 : 50);
    }
    this.relicStrip(760, 84, run.relics, extra, extra ? () => this.scene.start('Relics', { from: 'Camp' }) : undefined);
    this.helpButton(1530, 84, () => this.openHelp(this.helpLines(), false, { tune: run.tune, style: run.style }));
    this.backButton(t('toTitle'));

    // 小釜
    panel(this, PAD, 170, 1080, 530);
    [0, 1].forEach((i) => {
      const p = picked[i];
      const slot = new Tile(this, { id: `slot${i}`, x: PAD + 105, y: 262 + i * 164, w: 146, h: 146, color: C.deep, onTap: p ? () => this.unpick(i) : null });
      if (p) slot.add(matArt(this, 0, 0, p.mat, 112, p.trait));
    });
    if (run.found && !picked.length) this.drawFound(chosen);
    else if (this.stuffing) this.drawStuffing(chosen);
    else if (chosen && picked.length) this.drawChoices(chosen);
    else if (chosen) this.drawEditor(chosen);
    else if (picked.length) this.drawCan();
    else {
      if (this.note) rich(this, X, 210, this.note, { size: SIZE.body, color: C.ok, oy: 0, wrap: WIDE });
      label(this, X, 380, t('campEmpty'), { size: SIZE.body });
      label(this, X, 450, t('campIdle'), { color: C.mut });
    }
    this.drawMats();
    this.drawForecast();

    // 装備
    const jar = run.gear.find((g) => g.id === this.stuffing);
    for (let i = 0; i < slotsOf(run.tune, run.style); i++) {
      const g = run.gear[i] ?? null;
      const usable = !!g && (jar ? canStuff(run, jar, g) : true);
      const ring = !g ? undefined : g === jar ? C.change : g === chosen ? C.ink : undefined;
      gearCard(this, { tune: run.tune, style: run.style, stew: run.stew, id: `gear${i}`, i, g, ring, tags: g && !jar ? this.tagsOf(g) : undefined, dim: !!g && !usable && g !== jar, onTap: usable ? () => this.choose(g.id) : null });
    }
    const leave = run.road.length ? t('toRoad') : t('leave');
    button(this, { id: 'leave', x: W - 164, y: 1080 - 24 - 165, w: 248, h: 330, text: leave, primary: true, size: SIZE.body, onTap: () => this.leave() });
  }

  /** 入れた素材が、鍛錬か合成に足りているか */
  private get enough(): boolean {
    const [a, b] = this.picked;
    return !!a && (!b || a.mat === b.mat) && this.picked.length >= repairCost(this.run);
  }

  /** 使う素材の、変わり種の性質。素材が1つで済む時は、2つ目を使わない */
  private traits(): TraitId[] {
    return this.picked.slice(0, repairCost(this.run)).flatMap((p) => p.trait ?? []);
  }

  /** 装備の札に付ける、今の素材でできることの印 */
  private tagsOf(g: Gear): [string, number][] {
    const can = this.optionsFor(g);
    const out: [string, number][] = [];
    if (can.repair) out.push([t('tagRepair'), C.ok]);
    if (can.reforge) out.push([t('tagReforge'), C.change]);
    if (can.mix) out.push([t('tagMix'), C.gold]);
    return out;
  }

  /** 今の素材で、この装備にできること */
  private optionsFor(g: Gear) {
    const { run, enough } = this;
    const [a, b] = this.picked;
    return {
      repair: enough && canRepair(run, a!.mat, g),
      reforge: enough ? reforgeOf(run, a!.mat, g) : null,
      mix: !!a && !!b && canMix(run, a.mat, b.mat, g),
    };
  }

  /** あと何を入れると、何ができるか */
  private needMore(): string[] {
    return [...(this.enough ? [] : [tr('canSame')]), tr(isExtra(this.run.stew) ? 'canDiffExtra' : 'canDiff')];
  }

  /** 素材の札。変わり種を持っていれば、押すと選ぶ画面を出す */
  private drawMats(): void {
    const { run, picked } = this;
    MAT_IDS.forEach((k, i) => {
      const used = picked.filter((p) => p.mat === k).length;
      const left = haveMat(run, k) - used;
      const fine = fineCount(run.fine, k) - picked.filter((p) => p.mat === k && p.trait).length;
      // 素材1つで鍛錬できる時、同じ素材の2つ目は、煮汁にしか使えない
      const spare = repairCost(run) === 1 && picked[0]?.mat === k && !canDrink(run);
      const on = left > 0 && picked.length < 2 && !spare;
      const tap = fine ? () => this.openMats(k) : () => this.pick({ mat: k });
      const tile = new Tile(this, { id: `mat_${k}`, x: PAD + 200 + i * 340, y: 606, w: 310, h: 150, onTap: on ? tap : null });
      tile.add([matArt(this, -90, 0, k, 100), label(this, -20, fine ? -16 : 0, t('times', { n: left }), { size: SIZE.lead })]);
      if (fine) tile.add(rich(this, 140, 48, `${t('fine')}${fine}`, { ox: 1, color: C.gold, tips: false }));
      const gained = isExtra(run.stew) ? run.loot.filter((m) => m === k).length + run.lootFine.filter((m) => m.mat === k).length : 0;
      if (gained) tile.add(label(this, 140, -46, `+${gained}`, { ox: 1 }));
      tile.setAlpha(on ? 1 : 0.45);
    });
  }

  /** 系統の中から、入れる素材を選ぶ */
  private openMats(k: MatId): void {
    const { run } = this;
    const left = (trait?: TraitId) => (trait ? (run.fine[k][trait] ?? 0) : run.mats[k]) - this.picked.filter((p) => p.mat === k && p.trait === trait).length;
    const list = [undefined, ...TRAIT_IDS].filter((x) => left(x) > 0);
    this.openOverlay(() => {
      const rows = Math.ceil(list.length / 2);
      const top = 540 - (rows * 180 + 240) / 2;
      panel(this, 160, top, W - 320, rows * 180 + 240);
      label(this, W / 2, top + 76, t('matPick', { mat: t(`mat.${k}`) }), { display: true, size: SIZE.body, ox: 0.5 });
      list.forEach((trait, i) => {
        const tile = new Tile(this, {
          id: `pick_${trait ?? 'plain'}`, x: W / 2 + (i % 2 ? 395 : -395), y: top + 220 + Math.floor(i / 2) * 180, w: 760, h: 160,
          onTap: () => {
            this.closeOverlay();
            this.pick({ mat: k, trait });
          },
        });
        tile.add([
          matArt(this, -300, 0, k, 110, trait),
          label(this, -220, trait ? -32 : 0, matName(k, trait), { size: SIZE.body }),
          label(this, 350, 0, t('times', { n: left(trait) }), { ox: 1, size: SIZE.lead }),
        ]);
        if (trait) {
          const [key, n] = traitPlus(run.tune, trait);
          tile.add(rich(this, -220, 34, tr(`plus.${key}`, { n }), { color: C.mut }));
        }
      });
      label(this, W / 2, top + rows * 180 + 186, t('closeHint'), { ox: 0.5, color: C.mut });
    }, true);
  }

  /** 効果と耐久。補正の分も、数に入っている */
  private about(g: Gear, durability: string): string {
    const { run } = this;
    return gearAbout(statsOf(run.tune, run.style, run.stew, g), durability);
  }

  /** 装備を選ぶ前：この素材でできることの一覧と、装備がいらない作成と煮汁のボタン */
  private drawCan(): void {
    const { run, picked, enough: ready } = this;
    const [a, b] = picked as [Picked, Picked?];
    const extra = isExtra(run.stew);
    const made = b && recipeOf(a.mat, b.mat);
    const full = gearFull(run);
    const lines: string[] = [];
    const any = (f: (g: Gear) => unknown) => run.gear.some(f);
    if (ready) {
      const fix = any((g) => this.optionsFor(g).repair);
      const forge = any((g) => this.optionsFor(g).reforge);
      if (fix) lines.push(tr('canRepair'));
      if (forge) lines.push(tr('canReforge'));
      if (!fix && !forge) lines.push(tr('canNothing'));
    }
    if (!b) lines.push(...this.needMore());
    if (made && any((g) => this.optionsFor(g).mix)) lines.push(tr('canMix'));
    if (made && full) lines.push(tr('canSwap'));
    const buttons: Choice[] = [];
    if (made && !full) {
      const g = crafted(run, made, [a.trait, b.trait]);
      buttons.push({ id: 'make', text: t('campMake', { name: t(`gear.${made}`) }), about: this.about(g, t('durabilityMax', { max: g.max })), action: this.craftWith() });
    }
    if (b && extra) {
      const about = run.brew ? tr('drunk', { list: brewAbout(run.brew) }) : tr('drinkAbout', { list: brewAbout(brewPlus(run, a.mat, b.mat, [a.trait, b.trait])) });
      buttons.push({ id: 'drink', text: t('drinkButton'), about, action: canDrink(run) ? { type: 'drink', a: a.mat, b: b.mat, traitA: a.trait, traitB: b.trait } : undefined });
    }
    // ボタンが2段の時は、見出しを省いて場所を空ける
    const two = buttons.length > 1;
    if (!two) label(this, X, 214, t('campCan'), { color: C.mut });
    rich(this, X, two ? 190 : 244, lines.join('\n'), { oy: 0, wrap: WIDE, gap: 1.35 });
    this.drawRows(buttons);
  }

  private craftWith(replaceId?: number): Action {
    const [a, b] = this.picked as [Picked, Picked];
    return { type: 'craft', a: a.mat, b: b.mat, traitA: a.trait, traitB: b.trait, replaceId };
  }

  /** ボタンと、その説明を、下から積んで並べる */
  private drawRows(rows: Choice[]): void {
    rows.forEach((c, i) => {
      const y = 456 - (rows.length - 1 - i) * 144;
      const wide = 310;
      button(this, { id: c.id, x: X + wide / 2, y, w: wide, h: 130, text: c.text, primary: !!c.action, size: SIZE.note, onTap: c.action ? () => this.use(c.action!) : null });
      rich(this, X + wide + 24, y, c.about, { wrap: WIDE - wide - 30, gap: 1.1, color: c.action ? C.ink : C.mut });
    });
  }

  /** 素材と装備を選んだ時：できることをボタンで並べる */
  private drawChoices(g: Gear): void {
    const { run, enough: ready } = this;
    const [a, b] = this.picked as [Picked, Picked?];
    const gearId = g.id;
    const rows: Choice[] = [];
    /** 鍛錬で変わる所。壺には段がない */
    const change = (next: Gear) => {
      const list = [tr('maxUp', { a: `${g.d}/${g.max}`, b: `${next.d}/${next.max}` })];
      if (next.lv > g.lv) list.unshift(tr('lvUp', { a: g.lv + 1, b: next.lv + 1 }));
      return [joinItems(list), this.about(next, '').trim()].filter(Boolean).join('\n');
    };
    const traits = this.traits();
    if (ready) {
      const { mat } = a;
      const can = this.optionsFor(g);
      if (can.repair) rows.push({ id: 'repair', text: t('repairButton'), about: change(afterRepair(run, g, traits)), action: { type: 'repair', mat, gearId, traits } });
      const to = can.reforge;
      if (to) {
        const next = afterReforge(run, g, to, traits);
        const about = [tr('rowReforge', { name: t(`gear.${to}`) }), to === 'keepJar' ? t('rowJar') : this.about(next, t('durabilityMax', { max: next.max }))].join('\n');
        rows.push({ id: 'reforge', text: t('reforgeButton'), about, action: { type: 'reforge', mat, gearId, traits } });
      }
    }
    const made = b && recipeOf(a.mat, b.mat);
    if (made) {
      const [traitA, traitB] = [a.trait, b.trait];
      if (this.optionsFor(g).mix) rows.push({ id: 'mix', text: t('mixButton'), about: change(afterMix(run, g, a.mat, b.mat, [traitA, traitB])), action: { type: 'mix', a: a.mat, b: b.mat, traitA, traitB, gearId } });
      else if (isExtra(run.stew) && !g.inside) rows.push({ id: 'mix', text: t('mixButton'), about: t('rowFull') });
      const next = crafted(run, made, [traitA, traitB]);
      const full = gearFull(run);
      const heal = full ? releaseHeal(run, g) : 0;
      const first = t(full ? 'rowSwap' : 'rowMake', { name: t(`gear.${made}`) });
      const about = [heal ? joinItems([first, tr('plus.heal', { n: heal })]) : first, this.about(next, t('durabilityMax', { max: next.max }))];
      rows.push({ id: 'swap', text: full ? t('swapButton') : t('craftButton'), about: about.join('\n'), action: this.craftWith(full ? gearId : undefined) });
    }
    label(this, X, 218, gearTitle(g), { size: SIZE.body });
    if (rows.length) this.drawRows(rows);
    else {
      label(this, X, 360, t(b || ready ? 'rowNone' : 'campCan'), { color: C.mut });
      if (!b && !ready) rich(this, X, 400, this.needMore().join('\n'), { oy: 0, wrap: WIDE, gap: 1.35 });
    }
  }

  private helpLines(): string[] {
    const { run } = this;
    const n = repairCost(run);
    return [
      tr('help.camp.repair', { n, b: repairBonus(run) }),
      tr('help.camp.reforge', { n }),
      tr('help.camp.craft'),
      ...(isExtra(run.stew) ? [tr('help.camp.mix'), tr('help.camp.brew'), tr('help.camp.jar')] : []),
      tr('help.camp.edit'),
      ...(run.tune.discardHeal ? [tr('help.camp.release')] : []),
      tr('help.camp.keep'),
    ];
  }

  /** 選んだ装備の効果と、並べ替え、捨てる。壺なら、中身と「入れる」 */
  private drawEditor(g: Gear): void {
    const { run } = this;
    const i = run.gear.indexOf(g);
    label(this, X, 218, gearTitle(g), { size: SIZE.body });
    const heal = releaseHeal(run, g);
    const left = g.d <= 0 ? t('broken') : g.d === g.max ? t('durabilityMax', { max: g.max }) : t('durabilityOf', { d: g.d, max: g.max });
    if (g.inside) {
      const list = g.inside.map((x) => `${t(`gear.${x.k}`)} ${x.d}/${x.max}`);
      rich(this, X, 250, [left, g.inside.length ? joinItems(list) : t('jarEmpty'), t('stuffNote')].join('\n'), { color: C.mut, wrap: WIDE, oy: 0, gap: 1.05 });
    } else rich(this, X, 252, [this.about(g, left), plusLine(g.plus)].filter(Boolean).join('\n'), { color: C.mut, wrap: WIDE, oy: 0 });
    if (heal) rich(this, PAD + 1050, 218, tr('releaseHeal', { n: heal }), { ox: 1, color: C.ok });
    const move = (by: -1 | 1) => () => this.act({ type: 'moveGear', gearId: g.id, by });
    const b = { y: 452, w: 190, h: 130 };
    button(this, { ...b, id: 'left', x: X + 95, text: t('left'), onTap: i > 0 ? move(-1) : null });
    button(this, { ...b, id: 'right', x: X + 305, text: t('right'), onTap: i < run.gear.length - 1 ? move(1) : null });
    if (g.inside) {
      const room = run.gear.some((x) => canStuff(run, g, x));
      button(this, { ...b, id: 'stuff', x: X + 515, text: t('stuffButton'), primary: true, onTap: room ? () => this.startStuff(g.id) : null });
    }
    this.confirmButton({
      ...b, id: 'discard', x: X + 725, text: t('discard'), sure: t('discardSure'),
      onTap: () => {
        session.act({ type: 'discard', gearId: g.id });
        this.chosen = 0;
        this.disarm();
        this.redraw();
      },
    });
  }

  /** 壺に入れる装備を選ぶ */
  private drawStuffing(g?: Gear): void {
    label(this, X, 218, g ? t(`gear.${g.k}`) : t('stuffPick'), { size: SIZE.body, color: g ? C.ink : C.ok });
    label(this, X, 290, t('stuffNote'), { color: C.mut });
    const at = { y: 452, h: 130 };
    button(this, { ...at, id: 'stuff_go', x: X + 155, w: 310, text: t('stuffButton'), primary: true, onTap: g ? () => this.use({ type: 'stuff', jarId: this.stuffing, gearId: g.id }) : null });
    button(this, { ...at, id: 'stuff_cancel', x: X + 480, w: 300, text: t('cancel'), onTap: () => this.startStuff(0) });
  }

  /** 枠がいっぱいの時に拾った、不思議な壺 */
  private drawFound(g?: Gear): void {
    art(this, X + 60, 250, 'gear_oddJar', 110);
    label(this, X + 136, 224, t('foundJar'), { size: SIZE.body, color: C.ok });
    label(this, X + 136, 284, g ? t('takeRow', { name: t(`gear.${g.k}`) }) : t('foundPick'), { color: C.mut });
    const at = { y: 452, h: 130, w: 310 };
    button(this, { ...at, id: 'take', x: X + 155, text: t('takeJar'), primary: true, onTap: g ? () => this.use({ type: 'takeJar', replaceId: g.id }) : null });
    button(this, { ...at, id: 'leave_jar', x: X + 490, text: t('leaveJar'), onTap: () => this.use({ type: 'takeJar' }) });
  }

  /** 大釜の見込みと、次の敵 */
  private drawForecast(): void {
    const { run, picked } = this;
    const rx = PAD + 1110;
    const rw = W - PAD - rx;
    panel(this, rx, 170, rw, 330);
    label(this, rx + 36, 216, t(picked.length ? 'forecastAfter' : 'forecast'), { color: C.mut });
    // 小釜に入れた分を引いた残りを、勝った時の大釜で数える
    const rest = structuredClone({ mats: run.mats, fine: run.fine });
    for (const p of picked) pay(rest, p.mat, 1, [p.trait]);
    const f = relicOf(potMats({ ...run, ...rest, win: true }), run.tune);
    if (f) {
      art(this, rx + 90, 308, `relic_${f.id}`, 110);
      relicKind(this, rx + 170, 276, f.series, f.rank, C.gold);
      label(this, rx + 170, 334, t(`relic.${f.id}`), { size: SIZE.body });
      rich(this, rx + 36, 432, relicAbout(f.id), { wrap: rw - 60, gap: 1.05 });
    } else label(this, rx + rw / 2, 340, t('forecastNone'), { ox: 0.5, size: SIZE.body });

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
    const picked = this.picked.map((p) => `${p.mat}${p.trait ? `*${p.trait}` : ''}`).join('+');
    return `${fight}-${stats.repair + stats.reforge}-${stats.craft}-${picked}${at < 0 ? '' : `@${at}/${gear.length}`}${this.stuffing ? '!' : ''}`;
  }

  /** もう一度押すと、選ぶのをやめる */
  private choose(id: number): void {
    this.chosen = id === this.chosen ? 0 : id;
    this.note = '';
    this.disarm();
    this.redraw();
  }

  private startStuff(jarId: number): void {
    this.chosen = jarId ? 0 : this.stuffing;
    this.stuffing = jarId;
    this.disarm();
    this.redraw();
  }

  private pick(p: Picked): void {
    // 素材を入れたら、装備は選び直す
    this.chosen = this.stuffing = 0;
    this.note = '';
    this.disarm();
    this.picked.push(p);
    this.redraw();
  }

  private unpick(i: number): void {
    this.picked.splice(i, 1);
    this.chosen = 0;
    this.redraw();
  }

  /** 素材や装備を使う行動。終わったら、選んだ物を元に戻す */
  private use(a: Action): void {
    this.picked = [];
    this.chosen = this.stuffing = 0;
    this.act(a);
  }

  private act(a: Action): void {
    const events = session.act(a) ?? [];
    const gearName = (id: number) => t(`gear.${this.run.gear.find((g) => g.id === id)!.k}`);
    this.note = '';
    for (const e of events) {
      if (e.type === 'repaired' || e.type === 'mixed') {
        const g = this.run.gear.find((x) => x.id === e.gearId)!;
        this.note = g.inside ? t('doneRepairJar', { name: gearName(g.id) }) : e.great ? tr('doneGreat', { name: gearName(g.id) }) : tr('doneRepair', { name: gearName(g.id), n: g.lv + 1 });
      } else if (e.type === 'reforged') this.note = tr('doneReforge', { name: t(`gear.${e.k}`) });
      else if (e.type === 'crafted') this.note = tr('doneCraft', { name: t(`gear.${e.k}`) });
      else if (e.type === 'drunk') this.note = `${tr('doneDrink')}\n${tr('drinkAbout', { list: brewAbout(e.plus) })}`;
      else if (e.type === 'stuffed') this.note = tr('doneStuff', { name: t(`gear.${e.k}`) });
    }
    this.disarm();
    this.redraw();
  }

  private leave(): void {
    session.act({ type: 'leaveCamp' });
    this.scene.start(sceneFor(this.run));
  }
}
