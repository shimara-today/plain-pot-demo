import Phaser from 'phaser';
import { alive, intent, jarPicks, lastFight, planOf, redPart } from '../../core/battle.ts';
import type { BgmKey } from '../../assets/manifest.ts';
import { statsOf } from '../../core/style.ts';
import { tipFor, type TipId } from '../../core/tips.ts';
import type { Gear, Run } from '../../core/types.ts';
import { t, tr } from '../../i18n/index.ts';
import { audio } from '../audio.ts';
import { EventPlayer, type Stage } from '../fx/EventPlayer.ts';
import { session } from '../session.ts';
import { C, H, PAD, W, label, SIZE } from '../theme.ts';
import { art } from '../ui/art.ts';
import { Chip } from '../ui/Chip.ts';
import { ENEMY_W, EnemyView } from '../ui/EnemyView.ts';
import { rich } from '../ui/rich.ts';
import { Tile } from '../ui/Tile.ts';
import { brewBadge, button, CARD_W, CARD_Y, cardX, effectLines, gearAbout, gearCard, guideBar, HpBar, joinItems, joinSlash, panel, stewName, styleBadge } from '../ui/widgets.ts';
import type { Backdrop } from '../ui/backdrop.ts';
import { BaseScene } from './BaseScene.ts';
import { sceneFor } from './flow.ts';

/** 敵を並べる幅。右は、行動の欄 */
const FIELD = 1400;
const PLAN = { x: 1440, y: 160, w: 440, h: 546 };
/** ここから下は、自分の体力と手持ちを置く暗い面 */
const FLOOR = 630;

export class Battle extends BaseScene {
  private target = 0;
  /** 選んだ装備の番号。0 は素手、null はまだ選んでいない */
  private chosen: number | null = null;
  /** 壺から使う中身の番号 */
  private inside: number[] = [];
  private player: EventPlayer | null = null;
  private views = new Map<number, EnemyView>();
  private cards = new Map<number, Tile>();
  private run!: Run;
  /** 今出している、初回の説明 */
  private tip: TipId | null = null;

  constructor() {
    super('Battle');
  }

  override create(): void {
    this.run = session.run!;
    this.target = 0;
    this.unpick();
    this.player = null;
    this.input.on(Phaser.Input.Events.POINTER_DOWN, () => this.player?.skip());
    super.create();
  }

  protected override music(): BgmKey {
    return lastFight(session.run!) ? 'bgm_boss' : 'bgm_hunt';
  }

  /** 使える装備を先に、壊れた装備を右端に並べる */
  private order(): Gear[] {
    return [...this.run.gear].sort((a, b) => Number(a.d <= 0) - Number(b.d <= 0));
  }

  protected override backdrop(): Backdrop {
    return 'field';
  }

  protected draw(): void {
    const { run } = this;
    const b = run.battle!;
    if (!alive(b).some((e) => e.id === this.target)) this.target = alive(b)[0]?.id ?? 0;

    // 右はログのボタンがあるので、素材はその手前まで
    this.topBar(run, { place: t('join.items', { a: stewName(run.stew), b: t('fightOf', { n: run.fight, all: run.path.length }) }), right: 1450 });
    this.corner(() => this.openHelp([tr('help.battle1'), tr('help.battle2')], true, { tune: run.tune, style: run.style }), true);

    this.views.clear();
    this.add.rectangle(W / 2, (FLOOR + H) / 2, W, H - FLOOR, C.deep);
    const gap = 10;
    const { plan } = this;
    b.enemies.forEach((e, i) => {
      const x = (PAD + FIELD) / 2 + (i - (b.enemies.length - 1) / 2) * (ENEMY_W + gap);
      const view = new EnemyView(this, x, 392, e, intent(run, e), e.id === this.target, () => this.aim(e.id), plan?.run.battle!.enemies[i]!.hp);
      this.views.set(e.id, view);
    });

    const hero = run.heroes[0]!;
    const y = 680;
    art(this, PAD + 40, y, 'hero', 72);
    const hpText = label(this, PAD + 100, y - 4, t('hpOf', { hp: hero.hp, max: hero.max }), { size: SIZE.body });
    const bar = new HpBar(this, PAD + 380, y, 200, hero.hp, hero.max, C.ok, 36);
    // 予告のとおりに受けると減る分を、赤くする。装備を選んでいれば、使った後で数える
    const after = plan?.run ?? run;
    const red = redPart(run, after);
    bar.set(hero.hp, hero.max, red.left);
    styleBadge(this, PAD + 630, y, run.style, run.tune);
    brewBadge(this, PAD + 710, y, run.brew);
    const block = new Chip(this, PAD + 850, y, 'block');
    const thorns = new Chip(this, PAD + 1050, y, 'thorns');
    const weak = new Chip(this, PAD + 1250, y, 'weak');
    block.show(hero.block);
    thorns.show(hero.thorns);
    weak.show(hero.weak);

    this.cards.clear();
    const touch = this.sys.game.device.input.touch;
    this.order().forEach((g, i) => {
      const broken = g.d <= 0;
      this.cards.set(g.id, gearCard(this, { tune: run.tune, style: run.style, stew: run.stew, id: `gear${g.id}`, i, g, hint: touch || broken ? '' : `${i + 1}`, ring: this.chosen === g.id ? C.ink : undefined, dim: broken, breaks: !g.inside && g.d > 0 && after.gear.find((x) => x.id === g.id)?.d === 0, onTap: broken ? null : () => this.choose(g.id) }));
    });
    this.cards.set(0, gearCard(this, { tune: run.tune, style: run.style, stew: run.stew, id: 'fist', i: 6, g: null, k: 'fist', hint: touch ? '' : '0', ring: this.chosen === 0 ? C.ink : undefined, onTap: () => this.choose(0) }));
    this.drawPlan();
    // 赤い所の真ん中を指す
    this.drawTip(red.loss, bar.x + (bar.width * (red.left + hero.hp)) / 2 / hero.max);

    this.stage = {
      enemy: (id: number) => this.views.get(id)!,
      card: (id: number) => this.cards.get(id),
      hero: { x: PAD + 500, y },
      gain: { x: PAD + 1000, y },
      setHp: (hp: number) => {
        hpText.setText(t('hpOf', { hp, max: hero.max }));
        bar.drop(hp, hero.max);
      },
      setBlock: (n: number) => block.show(n),
      setThorns: (n: number) => thorns.show(n),
      setWeak: (n: number) => weak.show(n),
    };
  }

  /** 初回の説明。置く所が空いている時だけ出す */
  private drawTip(loss: number, redX: number): void {
    const { run } = this;
    const id = this.player ? null : tipFor(session.progress, run, this.chosen === null ? null : loss);
    const room = id === 'red' ? run.battle!.enemies.length === 1 : run.gear.length <= 4;
    this.tip = room ? id : null;
    if (!this.tip) return;
    // 赤い帯の上か、装備の札の右の空き
    if (this.tip === 'red') guideBar(this, redX, 652, 'red', 'down', 380, 290 - redX);
    else guideBar(this, cardX(run.gear.length) - CARD_W / 2, CARD_Y, this.tip, 'left', 420);
  }

  /** 選んだ装備を使った時の見込み */
  private get plan(): ReturnType<typeof planOf> {
    return this.chosen === null ? null : planOf(this.run, this.chosen, this.target, this.inside);
  }

  /** 行動の欄：選んだ装備、使うと起きること、決めるボタン */
  private drawPlan(): void {
    const { run } = this;
    const { x, y, w, h } = PLAN;
    const left = x + 28;
    panel(this, x, y, w, h);
    label(this, left, y + 40, t('turn', { n: run.battle!.turn }), { color: C.mut });
    const { plan } = this;
    const top = y + 84;
    const text = plan && rich(this, left, top, this.planText(plan.run), { oy: 0, wrap: w - 56, gap: 1.12, tips: false });
    if (!text) label(this, left, top + 24, t('planEmpty'), { size: SIZE.body });
    button(this, { id: 'act', x: x + w / 2, y: y + h - 88, w: w - 40, h: 140, text: t('actButton'), primary: true, size: SIZE.lead, onTap: plan ? () => void this.use() : null });
  }

  /** 使うとどうなるか。自分の番に起きることだけを書き、敵の次の行動は明かさない */
  private planText(after: Run): string {
    const { run, chosen } = this;
    const jar = run.gear.find((g) => g.id === chosen && g.inside);
    // 1つ目で敵を倒しきると2つ目は残るので、実際に減る物だけを出す
    const left = after.gear.find((g) => g.id === chosen)?.inside;
    const used = jar ? this.inside.map((id) => jar.inside!.find((g) => g.id === id)!).filter((g) => left!.find((x) => x.id === g.id)?.d !== g.d) : [];
    const own = run.gear.find((g) => g.id === chosen);
    // 使うと壊れる物は、名前の後ろに書く。壺の中身は、壊れると取り除かれる
    const breaks = (g: Gear) => (jar ? !left!.some((x) => x.id === g.id) : after.gear.find((x) => x.id === g.id)?.d === 0);
    const name = (g: Gear) => (breaks(g) ? t('planBreaks', { name: t(`gear.${g.k}`) }) : t(`gear.${g.k}`));
    const names = jar ? used.map(name) : [own ? name(own) : t('gear.fist')];
    const lines = [tr('planUse', { name: joinSlash(names) })];
    after.battle!.enemies.forEach((e, i) => {
      const was = run.battle!.enemies[i]!.hp;
      if (!was || was === e.hp) return;
      const hit = tr('planHit', { name: t(`enemy.${e.k}`), n: was - e.hp });
      lines.push(e.hp ? hit : joinItems([hit, t('planKill')]));
    });
    const [now, next] = [run.heroes[0]!, after.heroes[0]!];
    const gain = { atk: 0, all: 0, block: next.block - now.block, heal: next.hp - now.hp, thorns: next.thorns - now.thorns, d: 0 };
    if (gain.block || gain.heal || gain.thorns) lines.push(joinItems(effectLines(gain)));
    return lines.join('\n');
  }

  /** 壺の中から、使う装備を選ぶ */
  private openJar(jar: Gear): void {
    const { run } = this;
    const items = jar.inside!;
    const n = jarPicks(run, jar);
    let picked: number[] = this.chosen === jar.id ? [...this.inside] : [];
    const draw = () => {
      const w = 520;
      panel(this, 100, 180, W - 200, 720);
      label(this, W / 2, 256, t(`gear.${jar.k}`), { display: true, size: SIZE.lead, ox: 0.5 });
      label(this, W / 2, 330, items.length ? t('jarPick', { k: picked.length, n }) : t('jarEmpty'), { ox: 0.5, size: SIZE.body, color: C.ok });
      items.forEach((g, i) => {
        const at = picked.indexOf(g.id);
        const x = W / 2 + ((i % 3) - (Math.min(items.length, 3) - 1) / 2) * (w + 30);
        const y = items.length > 3 ? 450 + Math.floor(i / 3) * 190 : 530;
        const tap = () => {
          // 多く選んだら、先に選んだ物を外す
          picked = at >= 0 ? picked.filter((id) => id !== g.id) : [...picked, g.id].slice(-n);
          this.redraw();
        };
        const tile = new Tile(this, { id: `in${i}`, x, y, w, h: items.length > 3 ? 170 : 220, ring: at >= 0 ? C.ink : undefined, onTap: n ? tap : null });
        tile.add([
          art(this, -w / 2 + 75, 0, `gear_${g.k}`, 110),
          label(this, -w / 2 + 145, -46, t(`gear.${g.k}`), { size: SIZE.body }),
          rich(this, -w / 2 + 145, -14, gearAbout(statsOf(run.tune, run.style, run.stew, g), t('durabilityOf', { d: g.d, max: g.max })), { oy: 0, wrap: w - 160, color: C.mut, tips: false, gap: 1.05 }),
        ]);
        if (at >= 0 && n > 1) tile.add(label(this, w / 2 - 20, -60, `${at + 1}`, { ox: 1, size: SIZE.body, color: C.gold }));
      });
      const at = { y: 800, h: 140 };
      button(this, { ...at, id: 'jar_cancel', x: W / 2 - 280, w: 400, text: t('cancel'), onTap: () => this.closeOverlay() });
      button(this, {
        ...at, id: 'jar_go', x: W / 2 + 200, w: 480, text: t('jarGo'), primary: true, size: SIZE.body,
        onTap: picked.length
          ? () => {
              this.chosen = jar.id;
              this.inside = picked;
              this.closeOverlay();
            }
          : null,
      });
    };
    this.openOverlay(draw, true);
  }

  protected override mark(): string {
    const at = this.chosen === null ? '' : `@${this.chosen}${this.inside.length ? `:${this.inside.join('+')}` : ''}`;
    return this.player ? 'busy' : `${this.run.fight}-${this.run.stats.uses}-${this.target}${at}`;
  }

  private stage!: Stage;

  protected override openOverlay(draw: () => void, modal = false): void {
    // 演出の途中で描き直すと、動きが消えてしまう
    if (!this.player) super.openOverlay(draw, modal);
  }

  private aim(id: number): void {
    if (this.player || this.target === id) return;
    this.target = id;
    this.redraw();
  }

  private unpick(): void {
    this.chosen = null;
    this.inside = [];
  }

  /** 装備を選ぶ。同じ装備をもう一度押したら使う。壺は、中身を選ぶ画面を出す */
  private choose(gearId: number): void {
    if (this.player) return;
    const jar = this.run.gear.find((g) => g.id === gearId && g.inside);
    if (jar) return this.openJar(jar);
    if (this.chosen === gearId) return void this.use();
    if (this.chosen === null) session.told(this.tip);
    this.unpick();
    this.chosen = gearId;
    // 続けて Enter を押すと「行動する」になるように
    this.focusId = null;
    this.redraw();
  }

  /** 選んだ装備を使って、ターンを終える */
  private async use(): Promise<void> {
    if (this.player || this.chosen === null) return;
    const events = session.act({ type: 'useGear', gearId: this.chosen, targetId: this.target, inside: this.inside });
    if (!events) return;
    session.told(this.tip);
    this.unpick();
    const player = new EventPlayer(this, this.stage);
    this.player = player;
    this.game.canvas.dataset.screen = 'Battle:busy';
    await player.play(events);
    // 演出の途中で別の画面へ移っていたら、何もしない
    if (this.player !== player || !this.scene.isActive()) return;
    this.player = null;
    if (this.run.phase === 'battle') this.redraw();
    else this.leave();
  }

  /** 戦が終わった後の画面へ。最後の煮会に負けた時は記録済みで、大釜を通らない */
  private leave(): void {
    if (!session.run && session.result?.titles.length) audio.after('sfx_title');
    this.scene.start(session.run ? sceneFor(session.run) : 'Final');
  }

  /** 演出の途中で開くと、先の結果が見えてしまう */
  protected override openLog(): void {
    if (!this.player) super.openLog();
  }

  protected override openSettings(): void {
    this.player = null;
    if (this.run.phase === 'pot') this.leave();
    // 勝った直後なら、戻る先は次の画面
    else super.openSettings(sceneFor(this.run));
  }

  protected override back(): void {
    this.player = null;
    // 煮会が終わっていたら、結果を見ずに戻らせない
    if (this.run.phase === 'pot') this.leave();
    else super.back();
  }

  protected override onEnter(): void {
    void this.use();
  }

  protected override onKey(key: string): boolean {
    if (this.player) {
      this.player.skip();
      return true;
    }
    if (/^[0-6]$/.test(key)) {
      const g = key === '0' ? { id: 0, d: 1 } : this.order()[Number(key) - 1];
      if (g && g.d > 0) this.cards.get(g.id)?.press();
      return true;
    }
    const foes = alive(this.run.battle!);
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      const i = foes.findIndex((e) => e.id === this.target) + (key === 'ArrowLeft' ? -1 : 1);
      if (foes[i]) this.aim(foes[i].id);
      return true;
    }
    return false;
  }
}
