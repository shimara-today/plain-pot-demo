import { brewPlus, canStuff, gearFull, pay, releaseHeal, repairBonus, repairCost, traitPlus } from '../../core/camp.ts';
import { potMats, relicOf, type RelicResult } from '../../core/cauldron.ts';
import { isExtra } from '../../core/data/extra.ts';
import { recipeOf } from '../../core/data/gear.ts';
import { canAdd, choicesOf, enough, leftAll, leftOf, type Choice, type Picked } from '../../core/pick.ts';
import { slotsOf, statsOf } from '../../core/style.ts';
import { MAT_IDS, TRAIT_IDS, type Action, type Gear, type MatId, type Run, type TraitId } from '../../core/types.ts';
import { t, tr } from '../../i18n/index.ts';
import { session } from '../session.ts';
import { C, PAD, W, label, SIZE } from '../theme.ts';
import { art } from '../ui/art.ts';
import { rich } from '../ui/rich.ts';
import { Tile } from '../ui/Tile.ts';
import { HpBar, arrow, brewAbout, brewBadge, button, gearTitle, gearAbout, gearCard, joinItems, matArt, matName, matTokens, panel, plusLine, relicAbout, plusWords, relicKind, shortWords, styleBadge } from '../ui/widgets.ts';
import { BaseScene } from './BaseScene.ts';
import { sceneFor } from './flow.ts';

/** ボタン1つと、その説明。action がなければ、できない理由だけを出す */
interface Row {
  id: string;
  text: string;
  about: string;
  action?: Action;
  /** 装備を捨てるなど、間違えて押すと困る物 */
  weak?: boolean;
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
  /** できる物の札の、何ページ目か */
  private page = 0;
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
    new HpBar(this, PAD + 520, 88, 90, hero.hp, hero.max, C.ok);
    styleBadge(this, PAD + 660, 84, run.style, run.tune);
    if (extra) brewBadge(this, 1160, 84, run.brew);
    // 無限煮会は煮物が多いので、獲得した数は素材の札に出す
    if (run.loot.length && !extra) {
      label(this, 1010, 86, t('loot'), { color: C.mut });
      matTokens(this, 1104, 86, run.loot, run.loot.length > 5 ? 44 : 50);
    }
    this.relicStrip(760, 84, run, extra ? () => this.scene.start('Relics', { from: 'Camp' }) : undefined);
    this.corner(() => this.openHelp(this.helpLines(), false, { tune: run.tune, style: run.style }));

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
    else if (picked.length) this.drawList();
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

  /** 装備の札に付ける、今の素材でできることの印 */
  private tagsOf(g: Gear): [string, number][] {
    const tags = { repair: [t('tagRepair'), C.ok], reforge: [t('tagReforge'), C.change], mix: [t('tagMix'), C.gold] } as const;
    return choicesOf(this.run, this.picked, g).flatMap(({ id }): [string, number][] => (id in tags ? [[...tags[id as keyof typeof tags]]] : []));
  }

  /** 素材の札。変わり種を持っていれば、押すと選ぶ画面を出す */
  private drawMats(): void {
    const { run, picked } = this;
    MAT_IDS.forEach((k, i) => {
      const left = leftAll(run, picked, k);
      const fine = left - leftOf(run, picked, k);
      const on = canAdd(run, picked, k);
      const tap = fine ? () => this.openMats(k) : () => this.pick({ mat: k });
      const tile = new Tile(this, { id: `mat_${k}`, x: PAD + 200 + i * 340, y: 606, w: 310, h: 150, onTap: on ? tap : null });
      tile.add([matArt(this, -90, 0, k, 100), label(this, -20, 6, t('times', { n: left }), { size: SIZE.lead })]);
      if (fine) tile.add(rich(this, 142, 52, `${t('fine')}${fine}`, { ox: 1, color: C.gold, tips: false }));
      const gained = isExtra(run.stew) ? run.loot.filter((m) => m === k).length + run.lootFine.filter((m) => m.mat === k).length : 0;
      if (gained) tile.add(label(this, 142, -50, t('gained', { n: gained }), { ox: 1, color: C.ok }));
      tile.setAlpha(on ? 1 : 0.45);
    });
  }

  /** 系統の中から、入れる素材を選ぶ */
  private openMats(k: MatId): void {
    const { run } = this;
    const left = (trait?: TraitId) => leftOf(run, this.picked, k, trait);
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

  /** 装備を選ぶ前：できることの言葉と、できる物の札。装備がいらない作成と煮汁は、ここで決める */
  private drawList(): void {
    const { run, picked } = this;
    const [a, b] = picked as [Picked, Picked?];
    const extra = isExtra(run.stew);
    // 入れ替えの作成は、満杯の時はどの装備でもできるので、札にはしない
    const swaps = run.gear.flatMap((g) => choicesOf(run, picked, g).filter((c) => c.id !== 'craft').map((c) => ({ g, c })));
    const free = choicesOf(run, picked);
    const made = b && recipeOf(a.mat, b.mat);
    const swap = made && gearFull(run) ? made : null;
    const names: [Choice['id'], string, number][] = [
      ['repair', t('repair'), C.ok], ['reforge', t('reforge'), C.change], ['mix', t('mixForge'), C.gold], ['craft', t('craft'), C.ink], ['drink', t('brew'), C.ink],
    ];
    const ids = new Set([...swaps.map((x) => x.c.id), ...free.map((c) => c.id), ...(swap ? ['craft'] : [])]);
    let x = X;
    for (const [id, text, color] of names) if (ids.has(id)) x += label(this, x, 210, text, { size: SIZE.body, color }).width + 40;

    // 下の段：素材が1つなら次に入れる物、2つなら作成と煮汁
    const low = 448;
    const two = !!b && (free.length > 1 || (extra && (!!run.brew || (!!swap && !!free.length))));
    const w = two ? 425 : WIDE;
    const at = (i: number) => X + w / 2 + i * (w + 14);
    if (!b) {
      const lines = [...(enough(run, picked) ? [] : [tr('canSame')]), tr(extra ? 'canDiffExtra' : 'canDiff')];
      rich(this, X, low, lines.join('\n'), { wrap: WIDE, gap: 1.35 });
    } else {
      let n = 0;
      if (swap) rich(this, X + 8, low, `${t('swapInfo', { name: t(`gear.${swap}`) })}\n${tr('canSwap')}`, { color: C.mut, wrap: w, tips: false }), n++;
      for (const { id, action, next } of free) {
        const text = next ? t('campMake', { name: t(`gear.${next.k}`) }) : t('drinkButton');
        const about = next ? joinItems([shortWords(statsOf(run.tune, run.style, run.stew, next)).join(' '), t('durabilityMax', { max: next.max })]) : plusWords(brewPlus(run, a.mat, b.mat, [a.trait, b.trait]));
        this.wideButton(id, at(n++), low, w, text, about, () => this.use(action));
      }
      // もう飲んでいれば、押せないボタンに、効いている煮汁を出す
      if (extra && run.brew) this.wideButton('drink', at(n++), low, w, t('drinkButton'), plusWords(run.brew), null);
    }
    const lowUsed = !b || !!swap || !!free.length || (extra && !!run.brew);
    this.drawCards(swaps, lowUsed ? 1 : 2);
    if (!swaps.length && !swap && !free.length) label(this, X, 300, t('canNothing'), { color: C.mut });
  }

  /** 名前と効果の2行のボタン */
  private wideButton(id: string, x: number, y: number, w: number, text: string, about: string, onTap: (() => void) | null): void {
    const tile = new Tile(this, { id, x, y, w, h: 130, color: onTap ? C.gold : C.panel2, onTap });
    const color = onTap ? C.dark : C.ink;
    tile.add([label(this, 0, -28, text, { ox: 0.5, size: SIZE.body, color }), rich(this, 0, 32, about, { ox: 0.5, color, num: color, tips: false })]);
    if (!onTap) tile.setAlpha(0.5);
  }

  /** できる物の札。押すと、その装備を選ぶ。入りきらなければ「次へ」で送る */
  private drawCards(list: readonly { g: Gear; c: Choice }[], rows: number): void {
    const cols = 3;
    const room = rows * cols;
    const size = list.length > room ? room - 1 : room;
    const pages = Math.ceil(list.length / size);
    const from = (this.page % Math.max(1, pages)) * size;
    const w = 280;
    const place = (i: number) => ({ x: X + w / 2 + (i % cols) * (w + 14), y: 308 + Math.floor(i / cols) * 140, w, h: 130 });
    const color = { repair: C.ok, reforge: C.change, mix: C.gold, craft: C.ink, drink: C.ink };
    list.slice(from, from + size).forEach(({ g, c }, i) => {
      const to = c.next!;
      const tile = new Tile(this, { ...place(i), id: `can${this.run.gear.indexOf(g)}`, onTap: () => this.choose(g.id) });
      tile.add([art(this, -60, -26, `gear_${g.k}`, 66), arrow(this, 0, -26, color[c.id]), art(this, 60, -26, `gear_${to.k}`, 66)]);
      // 名前が変わらない時は、変わる所を書く
      const text = to.k !== g.k ? t(`gear.${to.k}`) : t('cardUp', { lv: to.lv + 1, max: to.max });
      tile.add(label(this, 0, 36, text, { ox: 0.5, color: color[c.id] }));
    });
    if (pages > 1) button(this, { ...place(size), id: 'more', text: t('more'), onTap: () => this.turn() });
  }

  private turn(): void {
    this.page++;
    this.redraw();
  }

  /** ボタンと、その説明を、下から積んで並べる。weak は、目立たせないボタン */
  private drawRows(rows: Row[]): void {
    rows.forEach((c, i) => {
      const y = 456 - (rows.length - 1 - i) * 144;
      const w = c.weak ? 210 : 310;
      button(this, { id: c.id, x: X + w / 2, y, w, h: 130, text: c.text, primary: !!c.action && !c.weak, color: c.weak ? C.deep : undefined, size: c.weak ? SIZE.note : SIZE.body, onTap: c.action ? () => this.use(c.action!) : null });
      rich(this, X + w + 24, y, c.about, { wrap: WIDE - w - 30, gap: 1.1, color: c.action && !c.weak ? C.ink : C.mut });
    });
  }

  /** 素材と装備を選んだ時：できることをボタンで並べる */
  private drawChoices(g: Gear): void {
    const { run, picked } = this;
    const [a, b] = picked as [Picked, Picked?];
    /** 鍛錬で変わる所。壺には段がない */
    const change = (next: Gear) => {
      const list = [tr('maxUp', { a: `${g.d}/${g.max}`, b: `${next.d}/${next.max}` })];
      if (next.lv > g.lv) list.unshift(tr('lvUp', { a: g.lv + 1, b: next.lv + 1 }));
      return [joinItems(list), this.about(next, '').trim()];
    };
    const full = gearFull(run);
    const rowOf = ({ id, next, heal }: Choice): [text: string, about: string[]] => {
      const made = next!;
      const name = t(`gear.${made.k}`);
      const whole = () => this.about(made, t('durabilityMax', { max: made.max }));
      const plus = heal ? tr('plus.heal', { n: heal }) : '';
      const first = (s: string) => (plus ? joinItems([s, plus]) : s);
      if (id === 'repair' || id === 'mix') {
        const [up, ...rest] = change(made);
        return [t(id === 'mix' ? 'mixButton' : 'repairButton'), [first(up!), ...rest]];
      }
      if (id === 'reforge') return [t('reforgeButton'), [first(tr('rowReforge', { name })), made.inside ? t('rowJar') : whole()]];
      return [t(full ? 'swapButton' : 'craftButton'), [first(t(full ? 'rowSwap' : 'rowMake', { name })), whole()]];
    };
    const choices = choicesOf(run, picked, g);
    // 心臓の丸煮がある時など、入れても使わない物は、手元に残る。その時のボタンは1つだけなので、見出しの下が空いている
    const rest = choices.length === 1 ? picked.find((p) => !choices[0]!.used.includes(p)) : undefined;
    if (rest) label(this, X, 290, t('rowLeft', { name: matName(rest.mat, rest.trait) }), { color: C.mut });
    const rows = choices.map((c): Row => {
      const [text, about] = rowOf(c);
      return { id: c.id, text, about: about.filter(Boolean).join('\n'), action: c.action, weak: c.id === 'craft' && full };
    });
    // 減っていない装備は強化鍛錬できないので、理由を出す
    const made = b && recipeOf(a.mat, b.mat);
    if (made && isExtra(run.stew) && !g.inside && !rows.some((r) => r.id === 'mix')) rows.unshift({ id: 'mix', text: t('mixButton'), about: t('rowFull') });
    label(this, X, 218, gearTitle(g), { size: SIZE.body });
    if (rows.length) this.drawRows(rows);
    else {
      const more = !b && !enough(run, picked);
      rich(this, X, 400, more ? [tr('canSame'), tr(isExtra(run.stew) ? 'canDiffExtra' : 'canDiff')].join('\n') : t('rowNone'), { wrap: WIDE, gap: 1.35, color: more ? C.ink : C.mut });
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
      rich(this, X, 250, [left, t('stuffNote')].join('\n'), { color: C.mut, wrap: 600, oy: 0, gap: 1.05 });
      button(this, { id: 'inside', x: X + 725, y: 310, w: 190, h: 130, text: t('insideButton'), onTap: () => this.openInside(run, g) });
    } else rich(this, X, 252, [this.about(g, left), plusLine(g.plus)].filter(Boolean).join('\n'), { color: C.mut, wrap: WIDE, oy: 0 });
    if (heal) rich(this, PAD + 1050, 210, tr('releaseHeal', { n: heal }), { ox: 1, color: C.ok });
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
    // 小釜に入れた分を引いた残りを、勝った時の大釜で数える
    const rest = structuredClone({ mats: run.mats, fine: run.fine });
    for (const p of picked) pay(rest, p.mat, 1, [p.trait]);
    const f = relicOf(potMats({ ...run, ...rest, win: true }), run.tune);
    const tile = new Tile(this, { id: 'forecast', x: rx + rw / 2, y: 245, w: rw, h: 150, color: C.panel, onTap: f ? () => this.openForecast(f) : null });
    tile.add(label(this, -rw / 2 + 170, -36, t(picked.length ? 'forecastAfter' : 'forecast'), { color: C.mut }));
    if (f) tile.add([art(this, -rw / 2 + 90, 0, `relic_${f.id}`, 110), label(this, -rw / 2 + 170, 28, t(`relic.${f.id}`), { size: SIZE.body })]);
    else tile.add(label(this, -rw / 2 + 170, 28, t('forecastNone'), { size: SIZE.body, color: C.mut }));

    panel(this, rx, 340, rw, 360);
    label(this, rx + 36, 390, t(run.road.length ? 'nextRoad' : 'nextFoe'), { color: C.mut });
    label(this, rx + rw - 36, 390, t('fightOf', { n: run.fight + 1, all: run.path.length }), { ox: 1, color: C.mut });
    if (run.road.length) return this.drawRoads(rx + 36);
    const next = run.path[run.fight]!;
    next.forEach((k, i) => {
      const w = (rw - 40) / next.length;
      const cx = rx + 20 + w * (i + 0.5);
      art(this, cx, 516, `enemy_${k}`, 150);
      label(this, cx, 638, t(`enemy.${k}`), { ox: 0.5, size: SIZE.body });
    });
  }

  /** 大釜の見込みの説明 */
  private openForecast(f: RelicResult): void {
    this.openOverlay(() => {
      panel(this, 360, 360, W - 720, 360);
      art(this, 510, 520, `relic_${f.id}`, 180);
      relicKind(this, 640, 430, f.series, f.rank, C.gold);
      label(this, 640, 504, t(`relic.${f.id}`), { display: true, size: SIZE.lead });
      rich(this, 640, 582, relicAbout(f.id), { size: SIZE.body, wrap: 880, tips: false });
      label(this, W / 2, 676, t('closeHint'), { ox: 0.5, color: C.mut });
    });
  }

  /** 次の行き先の下見。上下に1つずつ */
  private drawRoads(x: number): void {
    this.run.road.forEach((road, i) => {
      const y = 484 + i * 134;
      if ('event' in road) {
        art(this, x + 55, y, `event_${road.event}`, 110);
        label(this, x + 136, y, t(`event.${road.event}`), { size: SIZE.body });
        return;
      }
      road.foes.forEach((f, n) => {
        const cx = x + 55 + n * 215;
        art(this, cx, y, `enemy_${f.k}`, 110);
        if (f.strong) label(this, cx + 62, y, t('strong'), { color: C.hot });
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
    this.page = 0;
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
