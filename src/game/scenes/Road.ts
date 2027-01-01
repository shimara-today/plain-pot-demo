import { canChoose, canGoBack, isIdle, oddPotCost, springAmount } from '../../core/road.ts';
import { ENEMIES } from '../../core/data/enemies.ts';
import { EVENTS, type EventOption, type Road as RoadChoice } from '../../core/data/road.ts';
import { slotsOf } from '../../core/style.ts';
import type { Run } from '../../core/types.ts';
import { t, tr } from '../../i18n/index.ts';
import { audio } from '../audio.ts';
import { soundOf } from '../fx/sounds.ts';
import { session } from '../session.ts';
import { C, PAD, W, label, SIZE } from '../theme.ts';
import { art } from '../ui/art.ts';
import { rich } from '../ui/rich.ts';
import { Tile } from '../ui/Tile.ts';
import { joinSlash, button, gearCard, matTokens, stewName, tokensWidth } from '../ui/widgets.ts';
import type { Backdrop } from '../ui/backdrop.ts';
import { BaseScene } from './BaseScene.ts';
import { sceneFor } from './flow.ts';
import { enemyName } from '../ui/words.ts';

/** 無限煮会の、行き先を選ぶ画面と、出来事の画面 */
export class Road extends BaseScene {
  private run!: Run;
  /** 古い鍛冶場で打つ装備 */
  private chosen = 0;

  constructor() {
    super('Road');
  }

  override create(): void {
    this.run = session.run!;
    this.chosen = 0;
    super.create();
  }

  protected override backdrop(): Backdrop {
    return 'forest';
  }

  protected draw(): void {
    const { run } = this;
    this.topBar(run, {
      place: t('join.items', { a: stewName(run.stew), b: t('fightOf', { n: run.phase === 'event' ? run.fight : run.fight + 1, all: run.path.length }) }),
      hp: true,
      onRelics: run.phase === 'road' ? () => this.scene.start('Relics', { from: 'Road' }) : undefined,
    });
    this.corner(() => this.openHelp([tr('help.extra.road'), tr('help.extra.fine'), tr('help.extra.relic'), tr('help.extra.end')], false, { tune: run.tune, style: run.style }));

    if (run.phase === 'event') this.drawEvent();
    else this.drawChoices();

    const forge = run.event === 'forge';
    for (let i = 0; i < slotsOf(run.tune, run.style); i++) {
      const g = run.gear[i] ?? null;
      const tap = forge && g && !g.inside ? () => this.choose(g.id) : null;
      gearCard(this, { tune: run.tune, style: run.style, stew: run.stew, id: `gear${i}`, i, g, ring: g && g.id === this.chosen ? C.ink : undefined, onTap: tap });
    }
  }

  private drawChoices(): void {
    if (canGoBack(this.run)) button(this, { id: 'to_camp', x: PAD + 180, y: 240, w: 360, h: 130, text: t('backToCamp'), onTap: () => this.toCamp() });
    label(this, W / 2, 240, t('roadTitle'), { display: true, size: SIZE.lead, ox: 0.5 });
    this.run.road.forEach((road, i) => {
      const x = W / 2 + (i ? 440 : -440);
      const tile = new Tile(this, { id: `road${i}`, x, y: 508, w: 840, h: 400, color: C.panel, onTap: () => this.go(i) });
      this.fillChoice(tile, road);
    });
  }

  private fillChoice(tile: Tile, road: RoadChoice): void {
    if ('event' in road) {
      tile.add([
        art(this, 0, -96, `event_${road.event}`, 170),
        label(this, 0, 30, t(`event.${road.event}`), { display: true, size: SIZE.lead, ox: 0.5 }),
        rich(this, 0, 80, tr(`event.${road.event}.about`), { ox: 0.5, oy: 0, wrap: 780, color: C.mut, tips: false }),
      ]);
      return;
    }
    const strong = road.foes.some((f) => f.strong);
    road.foes.forEach((f, n) => {
      const x = (n - (road.foes.length - 1) / 2) * 280;
      tile.add([
        art(this, x, -96, `enemy_${f.k}`, 180),
        label(this, x, 24, enemyName(f.k, f.strong), { ox: 0.5, size: SIZE.body, color: f.strong ? C.hot : C.ink, fit: 270 }),
      ]);
    });
    const drops = road.foes.flatMap((f) => ENEMIES[f.k].drops);
    const size = 50;
    tile.add([
      label(this, 0, 84, t('roadDrops'), { ox: 0.5, color: C.mut }),
      matTokens(this, -tokensWidth(drops.length, size) / 2, 132, drops, size),
    ]);
    // 強敵が必ず落とす変わり種の性質
    const traits = [...new Set(road.foes.flatMap((f) => (f.strong && ENEMIES[f.k].trait) || []))].map((k) => t(`trait.${k}`));
    if (strong) tile.add(label(this, 0, 174, t('roadFine', { traits: joinSlash(traits) }), { ox: 0.5, color: C.hot }));
  }

  private drawEvent(): void {
    const { run } = this;
    const event = run.event!;
    // 題、絵、文、ボタンをひと組にして、上の帯と装備の間に置く
    label(this, W / 2, 210, t(`event.${event}`), { display: true, size: SIZE.lead, ox: 0.5 });
    art(this, W / 2, 338, `event_${event}`, 160);
    rich(this, W / 2, 468, tr(`event.${event}.about`), { ox: 0.5, size: SIZE.body, wrap: 1760 });
    if (event === 'forge') label(this, W / 2, 534, t('hammerPick'), { ox: 0.5, color: C.mut });
    const list = EVENTS[event];
    const w = list.length > 2 ? 340 : 640;
    list.forEach((option, i) => {
      const ok = canChoose(run, option) && (option !== 'hammer' || !!this.chosen);
      const x = W / 2 + (i - (list.length - 1) / 2) * (w + 24);
      const tile = button(this, { id: `option_${option}`, x, y: 632, w, h: 140, text: this.optionText(option), size: list.length > 2 ? SIZE.note : SIZE.body, onTap: ok ? () => this.pickOption(option) : null });
      // 押しても何も増えない物は、薄くする
      if (ok && isIdle(run, option)) tile.setAlpha(0.5);
    });
  }

  private optionText(option: EventOption): string {
    const { run } = this;
    switch (option) {
      case 'fang':
      case 'hide':
      case 'core':
        return t('option.trade', { name: t(`mat.${option}`) });
      case 'jar':
        return t('option.jar');
      case 'drink':
        return t('option.drink', { n: springAmount(run) });
      case 'gather':
        return t('option.gather');
      case 'hammer':
        return t('option.hammer', { n: run.tune.extra.forgeHp });
      case 'taste':
        return t('option.taste', { n: oddPotCost(run) });
      case 'pass':
        return t('option.pass');
    }
  }

  protected override mark(): string {
    const at = this.run.gear.findIndex((g) => g.id === this.chosen);
    return `${this.run.phase}-${this.run.fight}${at < 0 ? '' : `@${at}`}`;
  }

  private choose(id: number): void {
    this.chosen = id === this.chosen ? 0 : id;
    this.redraw();
  }

  private toCamp(): void {
    session.act({ type: 'backToCamp' });
    this.scene.start(sceneFor(this.run));
  }

  private go(i: number): void {
    session.act({ type: 'chooseRoad', i });
    this.scene.start(sceneFor(this.run));
  }

  private pickOption(option: EventOption): void {
    for (const e of session.act({ type: 'chooseEvent', option, gearId: this.chosen || undefined }) ?? []) {
      audio.play(soundOf(e));
    }
    this.scene.start(sceneFor(this.run));
  }
}
