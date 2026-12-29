import Phaser from 'phaser';
import { alive, intent } from '../../core/battle.ts';
import { isExtra } from '../../core/data/extra.ts';
import type { Gear, Run } from '../../core/types.ts';
import { t } from '../../i18n/index.ts';
import { EventPlayer } from '../fx/EventPlayer.ts';
import { session } from '../session.ts';
import { C, PAD, W, label } from '../theme.ts';
import { art } from '../ui/art.ts';
import { Chip } from '../ui/Chip.ts';
import { ENEMY_W, EnemyView } from '../ui/EnemyView.ts';
import type { Tile } from '../ui/Tile.ts';
import { HpBar, gearCard, matRow, styleBadge } from '../ui/widgets.ts';
import { BaseScene } from './BaseScene.ts';
import { sceneFor } from './flow.ts';

export class Battle extends BaseScene {
  private target = 0;
  private player: EventPlayer | null = null;
  private views = new Map<number, EnemyView>();
  private cards = new Map<number, Tile>();
  private run!: Run;

  constructor() {
    super('Battle');
  }

  override create(): void {
    this.run = session.run!;
    this.target = 0;
    this.player = null;
    this.input.on(Phaser.Input.Events.POINTER_DOWN, () => this.player?.skip());
    super.create();
  }

  /** 使える装備を先に、壊れた装備を右端に並べる */
  private order(): Gear[] {
    return [...this.run.gear].sort((a, b) => Number(a.d <= 0) - Number(b.d <= 0));
  }

  protected draw(): void {
    const { run } = this;
    const b = run.battle!;
    if (!alive(b).some((e) => e.id === this.target)) this.target = alive(b)[0]?.id ?? 0;

    label(this, PAD, 84, t('join.items', { a: t('stewOf', { n: run.stew }), b: t('fightOf', { n: run.fight, all: run.path.length }) }), { display: true, size: 46 });
    label(this, PAD + 510, 86, t('turn', { n: b.turn }), { color: C.mut });
    this.relicStrip(780, 84, run.relics, isExtra(run.stew));
    matRow(this, 1040, 84, run.mats, isExtra(run.stew) ? 44 : 60, run.fine);
    this.helpButton(1530, 84, () => this.openHelp([t('help.battle1'), t('help.battle2')], true, { tune: run.tune, style: run.style }));
    this.backButton(t('toTitle'));

    this.views.clear();
    const gap = 60;
    b.enemies.forEach((e, i) => {
      const x = W / 2 + (i - (b.enemies.length - 1) / 2) * (ENEMY_W + gap);
      const view = new EnemyView(this, x, 390, e, intent(run, e), e.id === this.target, () => this.aim(e.id));
      this.views.set(e.id, view);
    });

    const hero = run.heroes[0]!;
    const y = 680;
    art(this, PAD + 40, y, 'hero', 72);
    const hpText = label(this, PAD + 100, y - 4, t('hpOf', { hp: hero.hp, max: hero.max }), { size: 46 });
    const bar = new HpBar(this, PAD + 440, y, 420, hero.hp, hero.max, C.ok);
    styleBadge(this, PAD + 940, y, run.style, run.tune);
    const block = new Chip(this, PAD + 1110, y, 'block');
    const thorns = new Chip(this, PAD + 1310, y, 'thorns');
    const weak = new Chip(this, PAD + 1510, y, 'weak');
    block.show(hero.block);
    thorns.show(hero.thorns);
    weak.show(hero.weak);

    this.cards.clear();
    const touch = this.sys.game.device.input.touch;
    this.order().forEach((g, i) => {
      const broken = g.d <= 0;
      this.cards.set(g.id, gearCard(this, { tune: run.tune, style: run.style, stew: run.stew, id: `gear${g.id}`, i, g, hint: touch || broken ? '' : `${i + 1}`, dim: broken, onTap: broken ? null : () => this.use(g.id) }));
    });
    this.cards.set(0, gearCard(this, { tune: run.tune, style: run.style, stew: run.stew, id: 'fist', i: 6, g: null, k: 'fist', hint: touch ? '' : '0', onTap: () => this.use(0) }));

    this.stage = {
      enemy: (id: number) => this.views.get(id)!,
      card: (id: number) => this.cards.get(id),
      hero: { x: PAD + 500, y },
      setHp: (hp: number) => {
        hpText.setText(t('hpOf', { hp, max: hero.max }));
        bar.set(hp, hero.max);
      },
      setBlock: (n: number) => block.show(n),
      setThorns: (n: number) => thorns.show(n),
      setWeak: (n: number) => weak.show(n),
    };
  }

  protected override mark(): string {
    return this.player ? 'busy' : `${this.run.fight}-${this.run.stats.uses}-${this.target}`;
  }

  private stage!: ConstructorParameters<typeof EventPlayer>[1];

  protected override openOverlay(draw: () => void): void {
    // 演出の途中で描き直すと、動きが消えてしまう
    if (!this.player) super.openOverlay(draw);
  }

  private aim(id: number): void {
    if (this.player || this.target === id) return;
    this.target = id;
    this.redraw();
  }

  private async use(gearId: number): Promise<void> {
    if (this.player) return;
    const events = session.act({ type: 'useGear', gearId, targetId: this.target });
    if (!events) return;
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

  /** 戦が終わった後の画面へ。最後の煮に負けた時は記録済みで、大釜を通らない */
  private leave(): void {
    this.scene.start(session.run ? sceneFor(session.run) : 'Final');
  }

  protected override back(): void {
    this.player = null;
    // 煮が終わっていたら、結果を見ずに戻らせない
    if (this.run.phase === 'pot') this.leave();
    else super.back();
  }

  protected override onKey(key: string): boolean {
    if (this.player) {
      this.player.skip();
      return true;
    }
    if (/^[0-6]$/.test(key)) {
      const g = key === '0' ? { id: 0, d: 1 } : this.order()[Number(key) - 1];
      if (g && g.d > 0) void this.use(g.id);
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
