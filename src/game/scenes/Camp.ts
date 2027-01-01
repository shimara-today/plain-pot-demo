import { brewPlus, canStuff, gearFull, mixPlus, pay, releaseHeal, repairBonus, repairCost, traitPlus } from '../../core/camp.ts';
import { potMats, relicOf, type RelicResult } from '../../core/cauldron.ts';
import { isExtra } from '../../core/data/extra.ts';
import type { EnemyId } from '../../core/data/enemies.ts';
import type { EventId } from '../../core/data/road.ts';
import { recipeOf, type GearId } from '../../core/data/gear.ts';
import { moreMats } from '../../core/log.ts';
import { canAdd, choicesOf, enough, leftAll, leftOf, plansFor, type Choice, type Picked, type Plan } from '../../core/pick.ts';
import { slotsOf, statsOf } from '../../core/style.ts';
import { tipFor } from '../../core/tips.ts';
import { MAT_IDS, TRAIT_IDS, type Action, type GameEvent, type Gear, type MatId, type Run, type TraitId } from '../../core/types.ts';
import { t, tr } from '../../i18n/index.ts';
import { Fx } from '../fx/Fx.ts';
import { audio } from '../audio.ts';
import { soundOf } from '../fx/sounds.ts';
import { session } from '../session.ts';
import { C, H, PAD, W, label, SIZE } from '../theme.ts';
import { art } from '../ui/art.ts';
import { rich } from '../ui/rich.ts';
import { Tile } from '../ui/Tile.ts';
import { CARD_H, CARD_W, CARD_Y, cardX, arrow, brewAbout, brewBadge, button, effectLines, gearTitle, gearAbout, gearCard, guideBar, joinItems, matArt, matName, panel, plusLine, relicAbout, relicKind, shortWords } from '../ui/widgets.ts';
import { BaseScene } from './BaseScene.ts';
import { sceneFor } from './flow.ts';
import { enemyName } from '../ui/words.ts';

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
const WIDE = 1240;
/** 釜の欄の幅と、右の細い欄 */
const POT_W = 1490;
const SIDE = { x: PAD + POT_W + 20, w: W - 2 * PAD - POT_W - 20 };

/** 上の帯の煮汁の印。飲んだ時は、ここから湯気を出す */
const BREW = { x: 1340, y: 84 };
/** できることの色 */
const TONE: Record<Choice['id'], number> = { repair: C.ok, reforge: C.change, mix: C.gold, craft: C.ink, drink: C.ink };

/** from が to になる時に変わる所。名前か、Lvと耐久。壺にはLvがない */
function changeText(from: Gear, to: Gear): string {
  if (to.k !== from.k) return t(`gear.${to.k}`);
  return to.inside ? t('durabilityMax', { max: to.max }) : t('cardUp', { lv: to.lv + 1, max: to.max });
}

/** 小釜。素材と装備は選ぶだけで、消費するのは必ずボタンを押した時 */
export class Camp extends BaseScene {
  private run!: Run;
  /** 小釜に入れた素材（まだ使っていない） */
  private picked: Picked[] = [];
  /** 選んだ装備 */
  private chosen = 0;
  /** 装備を入れようとしている壺 */
  private stuffing = 0;
  /** 装備から素材を決めた。素材を替えても、装備は選んだまま */
  private fixed = false;
  /** 並べ替え、捨てる、壺の操作を出している */
  private tidy = false;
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
    this.fixed = this.tidy = false;
    this.note = [this.lootNote(), ...this.run.foundRelics.map((id) => t('foundRelic', { name: t(`relic.${id}`) })), ...(this.run.gotJar ? [t('gotJar')] : [])].filter(Boolean).join('\n');
    super.create();
  }

  /** 直前の戦で手に入れた素材。小釜に着いた時だけ出す */
  private lootNote(): string {
    const { loot, lootFine } = this.run;
    const count = new Map<string, number>();
    for (const name of [...loot.map((m) => matName(m)), ...lootFine.map((m) => matName(m.mat, m.trait))]) count.set(name, (count.get(name) ?? 0) + 1);
    return count.size ? t('gotMats', { list: joinItems([...count].map(([name, n]) => `${name}${t('times', { n })}`)) }) : '';
  }

  protected override readonly backdrop = 'camp';

  protected draw(): void {
    const { run, picked } = this;
    const extra = isExtra(run.stew);
    const chosen = run.gear.find((g) => g.id === this.chosen);

    // 素材は下の札に出すので、上の帯には置かない
    this.topBar(run, { place: t('camp'), hp: true, mats: false, onRelics: extra ? () => this.scene.start('Relics', { from: 'Camp' }) : undefined });
    if (extra) brewBadge(this, BREW.x, BREW.y, run.brew);
    this.corner(() => this.openHelp(this.helpLines(), false, { tune: run.tune, style: run.style }), true);

    // 小釜
    panel(this, PAD, 170, POT_W, 530);
    [0, 1].forEach((i) => {
      const p = picked[i];
      const slot = new Tile(this, { id: `slot${i}`, x: PAD + 105, y: 262 + i * 164, w: 146, h: 146, color: C.deep, onTap: p ? () => this.unpick(i) : null });
      if (p) slot.add(matArt(this, 0, 0, p.mat, 112, p.trait));
    });
    if (run.found && !picked.length) this.drawFound(chosen);
    else if (this.stuffing) this.drawStuffing(chosen);
    else if (chosen && picked.length) this.drawChoices(chosen);
    else if (chosen && this.tidy) this.drawEditor(chosen);
    else if (chosen) this.drawPlans(chosen);
    else if (picked.length) this.drawList();
    else {
      if (this.note) rich(this, X, 210, this.note, { size: SIZE.body, color: C.ok, oy: 0, wrap: WIDE });
      const empty = label(this, X, 400, t('campEmpty'), { size: SIZE.body });
      if (tipFor(session.progress, run)) guideBar(this, X + empty.width + 24, 400, 'camp', 'left', Math.min(660, X + WIDE - empty.x - empty.width - 110));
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
    const tags: Partial<Record<Choice['id'], string>> = { repair: t('tagRepair'), reforge: t('tagReforge'), mix: t('tagMix') };
    return choicesOf(this.run, this.picked, g).flatMap(({ id }): [string, number][] => (tags[id] ? [[tags[id], TONE[id]]] : []));
  }

  /** 素材の札。変わり種を持っていれば、押すと選ぶ画面を出す */
  private drawMats(): void {
    const { run, picked } = this;
    MAT_IDS.forEach((k, i) => {
      const left = leftAll(run, picked, k);
      const fine = left - leftOf(run, picked, k);
      const on = canAdd(run, picked, k);
      const tap = fine ? () => this.openMats(k) : () => this.pick({ mat: k });
      const tile = new Tile(this, { id: `mat_${k}`, x: PAD + 265 + i * 480, y: 604, w: 460, h: 156, onTap: on ? tap : null });
      tile.add([matArt(this, -145, 0, k, 124), label(this, -60, 0, t('times', { n: left }), { size: SIZE.lead })]);
      if (fine) tile.add(rich(this, 212, 44, t('fineCount', { n: fine }), { ox: 1, color: C.gold, tips: false }));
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
          matArt(this, -310, 0, k, 100, trait),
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
    // 入れ替えの作成は、満杯の時はどの装備でもできるので、札にはしない
    const swaps = run.gear.flatMap((g) => choicesOf(run, picked, g).filter((c) => c.id !== 'craft').map((c) => ({ g, c })));
    const free = choicesOf(run, picked);
    const made = b && recipeOf(a.mat, b.mat);
    const swap = made && gearFull(run) ? made : null;
    const names: [Choice['id'], string][] = [['repair', t('repair')], ['reforge', t('reforge')], ['mix', t('mixForge')], ['craft', t('craft')], ['drink', t('brew')]];
    const ids = new Set([...swaps.map((x) => x.c.id), ...free.map((c) => c.id), ...(swap ? ['craft'] : [])]);
    let x = X;
    for (const [id, text] of names) if (ids.has(id)) x += label(this, x, 210, text, { size: SIZE.body, color: TONE[id] }).width + 40;

    // 下の段：素材が1つなら次に入れる物、2つなら作成と煮汁
    const low = 448;
    const two = free.length + (swap ? 1 : 0) > 1;
    const w = two ? (WIDE - 14) / 2 : WIDE;
    const at = (i: number) => X + w / 2 + i * (w + 14);
    if (!b) rich(this, X, low, this.needMore(), { wrap: WIDE, gap: 1.35 });
    else {
      let n = 0;
      if (swap) rich(this, X + 8, low, `${t('swapInfo', { name: t(`gear.${swap}`) })}\n${tr('canSwap')}`, { color: C.mut, wrap: w, tips: false }), n++;
      for (const { id, action, next } of free) {
        const text = next ? t('campMake', { name: t(`gear.${next.k}`) }) : t('drinkButton');
        const about = next ? joinItems([shortWords(statsOf(run.tune, run.style, run.stew, next)).join(' '), t('durabilityMax', { max: next.max })]) : brewAbout(brewPlus(run, a.mat, b.mat, [a.trait, b.trait]));
        this.wideButton(id, at(n++), low, w, text, about, () => this.use(action));
      }
    }
    const lowUsed = !b || !!swap || !!free.length;
    this.drawCards(swaps, lowUsed ? 1 : 2);
    if (!swaps.length && !swap && !free.length) label(this, X, 300, t('canNothing'), { color: C.mut });
  }

  /** 素材が1つの時、次に入れる物 */
  private needMore(): string {
    return [...(enough(this.run, this.picked) ? [] : [tr('canSame')]), tr(isExtra(this.run.stew) ? 'canDiffExtra' : 'canDiff')].join('\n');
  }

  /** 名前と効果の2行のボタン */
  private wideButton(id: string, x: number, y: number, w: number, text: string, about: string, onTap: () => void): void {
    const tile = new Tile(this, { id, x, y, w, h: 130, color: C.gold, onTap });
    const color = C.dark;
    tile.add([label(this, 0, -28, text, { ox: 0.5, size: SIZE.body, color }), rich(this, 0, 32, about, { ox: 0.5, color, num: color, tips: false })]);
  }

  /** できる物の札。押すと、その装備を選ぶ。入りきらなければ「次へ」で送る */
  private drawCards(list: readonly { g: Gear; c: Choice }[], rows: number): void {
    const cols = 4;
    const room = rows * cols;
    const size = list.length > room ? room - 1 : room;
    const pages = Math.ceil(list.length / size);
    const from = (this.page % Math.max(1, pages)) * size;
    const w = 299;
    const place = (i: number) => ({ x: X + w / 2 + (i % cols) * (w + 14), y: 308 + Math.floor(i / cols) * 140, w, h: 130 });
    list.slice(from, from + size).forEach(({ g, c }, i) => {
      const to = c.next!;
      const tile = new Tile(this, { ...place(i), id: `can${this.run.gear.indexOf(g)}`, onTap: () => this.choose(g.id) });
      tile.add([art(this, -60, -26, `gear_${g.k}`, 66), arrow(this, 0, -26, TONE[c.id]), art(this, 60, -26, `gear_${to.k}`, 66)]);
      tile.add(label(this, 0, 36, changeText(g, to), { ox: 0.5, color: TONE[c.id] }));
    });
    if (pages > 1) button(this, { ...place(size), id: 'more', text: t('more'), onTap: () => this.turn() });
  }

  /** 装備にできることの札。上の段は素材ごと、下の段は強化鍛錬。押すと、素材を釜に入れる */
  private drawPlans(g: Gear): void {
    const { run } = this;
    const name = label(this, X, 210, gearTitle(g), { size: SIZE.body });
    const left = g.d <= 0 ? t('broken') : t('durabilityOf', { d: g.d, max: g.max });
    const facts = g.inside ? [tr('jarInside', { n: g.inside.length, all: run.tune.extra.jarSize })] : effectLines(statsOf(run.tune, run.style, run.stew, g));
    rich(this, name.x + name.width + 40, 212, joinItems([...facts, left]), { color: C.mut });
    const plans = plansFor(run, g);
    if (!plans.length) rich(this, X, 380, tr('plansNone'), { color: C.mut });
    const w = 342;
    const kind = { repair: t('repair'), reforge: t('reforge'), mix: t('mixShort') };
    for (const low of [false, true]) {
      plans.filter((p) => (p.id === 'mix') === low).forEach((p, i) => {
        const ok = !p.short.length;
        const tile = new Tile(this, { id: `plan_${p.mats.join('+')}`, x: X + w / 2 + i * (w + 14), y: low ? 448 : 308, w, h: 130, onTap: ok ? () => this.follow(p) : null });
        p.picked.forEach((m, n) => tile.add(matArt(this, -132 + n * 62, -28, m.mat, 58, m.trait)));
        const at = -132 + p.picked.length * 62;
        const name = label(this, w / 2 - 14, -28, kind[p.id], { ox: 1, color: TONE[p.id] });
        const room = name.x - (at + 80);
        // 言葉が長くて絵と重なる時は、装備が変わらない物なら絵を省き、変わる物なら言葉を縮める
        const drop = name.width > room && p.id !== 'reforge';
        if (!drop) tile.add([arrow(this, at - 12, -28, TONE[p.id]), art(this, at + 42, -28, `gear_${p.next.k}`, 66)]);
        tile.add(name.setScale(Math.min(1, (drop ? name.x - at + 24 : room) / name.width)));
        const gain = p.mats.length > 1 ? mixPlus(run.tune, p.mats[0]!, p.mats[1]!) : null;
        const about = !ok
          ? joinItems(p.short.map((x) => t('matShort', { mat: t(`mat.${x.mat}`), have: x.have, need: x.need })))
          : gain
            ? joinItems([tr(`plus.${gain[0]}`, { n: gain[1] }), t('durabilityMax', { max: p.next.max })])
            : changeText(g, p.next);
        tile.add(rich(this, 0, 38, about, { ox: 0.5, tips: false, color: ok ? C.ink : C.hot }));
        if (!ok) tile.setAlpha(0.5);
      });
    }
    button(this, { id: 'tidy', x: X + WIDE - 79, y: 378, w: 158, h: 270, text: t('tidy'), onTap: () => this.setTidy(true) });
  }

  /** 札の素材を釜に入れる。まだ消費しない */
  private follow(p: Plan): void {
    this.picked = [...p.picked];
    this.fixed = true;
    this.note = '';
    this.disarm();
    this.redraw();
  }

  private setTidy(on: boolean): void {
    this.tidy = on;
    this.disarm();
    this.redraw();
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
      rich(this, X, 400, more ? this.needMore() : t('rowNone'), { wrap: WIDE, gap: 1.35, color: more ? C.ink : C.mut });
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
      tr('help.camp.plan'),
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
      rich(this, X, 250, [left, t('stuffNote')].join('\n'), { color: C.mut, wrap: 620, oy: 0, gap: 1.05 });
      button(this, { id: 'inside', x: X + 725, y: 300, w: 190, h: 130, text: t('insideButton'), onTap: () => this.openInside(run, g) });
    } else rich(this, X, 252, [this.about(g, left), plusLine(g.plus)].filter(Boolean).join('\n'), { color: C.mut, wrap: WIDE, oy: 0 });
    if (heal) rich(this, X + WIDE, 210, tr('releaseHeal', { n: heal }), { ox: 1, color: C.ok });
    const move = (by: -1 | 1) => () => this.act({ type: 'moveGear', gearId: g.id, by });
    const b = { y: 452, w: 190, h: 130 };
    button(this, { ...b, id: 'left', x: X + 95, text: t('left'), onTap: i > 0 ? move(-1) : null });
    button(this, { ...b, id: 'right', x: X + 305, text: t('right'), onTap: i < run.gear.length - 1 ? move(1) : null });
    if (g.inside) {
      const room = run.gear.some((x) => canStuff(run, g, x));
      button(this, { ...b, id: 'stuff', x: X + 515, text: t('stuffButton'), primary: true, onTap: room ? () => this.startStuff(g.id) : null });
    }
    button(this, { ...b, id: 'tidy_back', x: X + WIDE - 95, text: t('back'), onTap: () => this.setTidy(false) });
    this.confirmButton({
      ...b, id: 'discard', x: X + 725, text: t('discard'), sure: t('discardSure'),
      onTap: () => this.use({ type: 'discard', gearId: g.id }),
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
    // 小釜に入れた分を引いた残りを、勝った時の大釜で数える
    const rest = structuredClone({ mats: run.mats, fine: run.fine });
    for (const p of picked) pay(rest, p.mat, 1, [p.trait]);
    const f = relicOf(potMats({ ...run, ...rest, win: true }), run.tune);
    const { x, w } = SIDE;
    const cx = x + w / 2;
    const pot = new Tile(this, { id: 'forecast', x: cx, y: 245, w, h: 150, color: C.panel, onTap: f ? () => this.openForecast(f) : null });
    pot.add([art(this, -84, 0, 'icon_pot', 96).setAlpha(f ? 1 : 0.4), arrow(this, 0, 0)]);
    if (f) pot.add(art(this, 84, 0, `relic_${f.id}`, 110));
    else pot.add(label(this, 84, 0, t('minus'), { ox: 0.5, size: SIZE.lead, color: C.dim }));

    // 次の敵か、2つの行き先。強敵は赤い輪で示す。押すと名前が出る
    const next = new Tile(this, { id: 'next', x: cx, y: 520, w, h: 360, color: C.panel, onTap: () => this.openNext() });
    const rows = this.nextRows();
    rows.forEach((row, i) => {
      const y = rows.length > 1 ? -86 + i * 172 : 0;
      const size = row.length > 2 ? 84 : rows.length > 1 ? 110 : 130;
      row.forEach(({ key, strong }, n) => {
        const at = (n - (row.length - 1) / 2) * (size + 14);
        if (strong) next.add(this.add.circle(at, y, size / 2 + 3).setStrokeStyle(7, C.danger));
        next.add(art(this, at, y, key, strong ? size - 8 : size));
      });
    });
    if (rows.length > 1) next.add(this.add.rectangle(0, 0, w - 50, 4, C.line));
  }

  /** 次に会う物。行き先を選べる時は2行 */
  private nextRows(): { key: `enemy_${EnemyId}` | `event_${EventId}`; name: string; strong: boolean }[][] {
    const { run } = this;
    const foe = (k: EnemyId, strong = false) => ({ key: `enemy_${k}` as const, name: enemyName(k, strong), strong });
    if (!run.road.length) return [run.path[run.fight]!.map((k) => foe(k))];
    return run.road.map((road) => ('event' in road ? [{ key: `event_${road.event}` as const, name: t(`event.${road.event}`), strong: false }] : road.foes.map((f) => foe(f.k, f.strong))));
  }

  private openNext(): void {
    const { run } = this;
    const rows = this.nextRows();
    this.openOverlay(() => {
      const h = 250 + rows.length * 270;
      const top = (H - h) / 2;
      panel(this, 260, top, W - 520, h);
      label(this, W / 2, top + 70, t('join.items', { a: t(run.road.length ? 'nextRoad' : 'nextFoe'), b: t('fightOf', { n: run.fight + 1, all: run.path.length }) }), { display: true, size: SIZE.body, ox: 0.5 });
      rows.forEach((row, i) =>
        row.forEach(({ key, name, strong }, n) => {
          const x = W / 2 + (n - (row.length - 1) / 2) * 440;
          const y = top + 210 + i * 270;
          art(this, x, y, key, 150);
          label(this, x, y + 106, name, { ox: 0.5, size: SIZE.body, color: strong ? C.hot : C.ink });
        }),
      );
      label(this, W / 2, top + h - 46, t('closeHint'), { ox: 0.5, color: C.mut });
    });
  }

  /** 大釜の見込みの説明 */
  private openForecast(f: RelicResult): void {
    this.openOverlay(() => {
      panel(this, 360, 290, W - 720, 430);
      label(this, W / 2, 346, t(this.picked.length ? 'forecastAfter' : 'forecast'), { ox: 0.5, color: C.mut });
      art(this, 510, 520, `relic_${f.id}`, 180);
      relicKind(this, 640, 430, f.series, f.rank, C.gold);
      label(this, 640, 504, t(`relic.${f.id}`), { display: true, size: SIZE.lead });
      rich(this, 640, 582, relicAbout(f.id), { size: SIZE.body, wrap: 880, tips: false });
      label(this, W / 2, 676, t('closeHint'), { ox: 0.5, color: C.mut });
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
    // 装備から素材を決めた後にもう一度押したら、札の一覧へ戻る
    const back = this.fixed && this.picked.length > 0;
    if (back) this.picked = [];
    this.chosen = id === this.chosen && !back ? 0 : id;
    this.fixed = this.tidy = false;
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
    // 素材を入れたら、装備は選び直す。装備から素材を決めた時は、そのまま
    if (!this.fixed) this.chosen = 0;
    this.stuffing = 0;
    this.note = '';
    this.page = 0;
    this.disarm();
    this.picked.push(p);
    this.redraw();
  }

  private unpick(i: number): void {
    this.picked.splice(i, 1);
    if (!this.fixed) this.chosen = 0;
    this.redraw();
  }

  /** 素材や装備を使う行動。終わったら、選んだ物を元に戻す */
  private use(a: Action): void {
    this.picked = [];
    this.chosen = this.stuffing = 0;
    this.fixed = this.tidy = false;
    this.act(a);
  }

  /** 素材が小釜に入り、できた装備が自分の枠に収まる */
  private async showCook(fx: Fx, mats: readonly Picked[], k: GearId, slot: number): Promise<void> {
    const [x, y] = [PAD + POT_W / 2, 520];
    panel(this, x - POT_W / 2, 170, POT_W, 530);
    const pot = art(this, x, y, 'icon_pot', 256);
    mats.forEach((p, i) => {
      fx.toss(matArt(this, PAD + 105, 262 + i * 164, p.mat, 112, p.trait), x, y - 88, i * 60, 220);
    });
    await fx.wait(260);
    fx.move(pot, { angle: { from: -4, to: 4 }, yoyo: true, repeat: 2 }, 40, 'Sine.easeInOut');
    fx.steam(x, y - 100, 130, 7, 16);
    await fx.wait(220);
    const o = art(this, x, y - 100, `gear_${k}`, 210).setDepth(20);
    const scale = o.scale;
    fx.burst(x, 360, [C.gold, C.ink], 10, { w: 90, h: 90, far: 260, fall: 180, ms: 420 });
    fx.move(o, { y: 340, scale: { from: scale * 0.3, to: scale } }, 130, 'Back.easeOut');
    await fx.wait(190);
    fx.move(o, { x: cardX(slot), y: CARD_Y - 96, scale: scale / 2 }, 130, 'Quad.easeIn');
    await fx.wait(140);
  }

  /** 描き直した画面の上に重ねる、軽い演出。操作は止めない */
  private showLight(a: Action, events: readonly GameEvent[], was: readonly Gear[]): void {
    const fx = new Fx(this);
    const at = (id: number) => cardX(this.run.gear.findIndex((g) => g.id === id));
    for (const e of events) {
      if (e.type === 'repaired' || e.type === 'mixed') {
        const strong = e.type === 'mixed' || !!e.great;
        const x = at(e.gearId);
        fx.flash(x, CARD_Y, CARD_W, CARD_H, strong ? 300 : 180);
        fx.burst(x, CARD_Y + 124, [C.gold, C.ink], strong ? 16 : 8, { bit: strong ? 30 : 22, far: strong ? 240 : 170, fall: 120, ms: strong ? 520 : 360 });
        const up = this.run.gear.find((g) => g.id === e.gearId)!.d - (was.find((g) => g.id === e.gearId)?.d ?? 0);
        if (up > 0) fx.pop(x, CARD_Y + 60, `+${up}`, C.gold, SIZE.head);
      } else if (e.type === 'reforged' || e.type === 'crafted') fx.flash(at(e.gearId), CARD_Y, CARD_W, CARD_H, 260);
      else if (e.type === 'drunk') fx.steam(BREW.x, BREW.y, 90, 7, 10, C.change);
      else if (e.type === 'stuffed' && a.type === 'stuff') {
        const from = was.findIndex((g) => g.id === a.gearId);
        const o = art(this, cardX(from), CARD_Y - 96, `gear_${e.k}`, 104).setDepth(20);
        fx.move(o, { x: at(e.jarId), scale: o.scale * 0.4, onComplete: () => o.destroy() }, 260, 'Quad.easeIn');
      }
    }
  }

  private act(a: Action): void {
    const was = structuredClone(this.run.gear);
    const held = structuredClone({ mats: this.run.mats, fine: this.run.fine });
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
    const finish = () => {
      this.redraw();
      this.showLight(a, events, was);
    };
    for (const e of events) audio.play(soundOf(e));
    const made = events.find((e) => e.type === 'reforged' || e.type === 'crafted');
    if (!made) return finish();
    // 鍛え直しは、入れた数より多く減ることがあるので、減った分を数える
    const mats: Picked[] = moreMats(this.run, held).flatMap(({ mat, trait, n }) => Array.from({ length: n }, () => ({ mat, trait })));
    void this.animate((f) => this.showCook(f, mats, made.k, this.run.gear.findIndex((g) => g.id === made.gearId))).then(finish);
  }

  private leave(): void {
    session.told('camp');
    session.act({ type: 'leaveCamp' });
    this.scene.start(sceneFor(this.run));
  }
}
