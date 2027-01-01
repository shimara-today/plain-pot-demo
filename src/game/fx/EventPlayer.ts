import Phaser from 'phaser';
import type { GameEvent } from '../../core/types.ts';
import { t } from '../../i18n/index.ts';
import { C, H, W, css, label, SIZE } from '../theme.ts';
import type { EnemyView } from '../ui/EnemyView.ts';
import type { Tile } from '../ui/Tile.ts';

/** 演出が触ってよい、画面の部品 */
export interface Stage {
  enemy(id: number): EnemyView;
  card(gearId: number): Tile | undefined;
  hero: { x: number; y: number };
  /** 守りとトゲが増えた時に、数を出す所 */
  gain: { x: number; y: number };
  setHp(hp: number): void;
  setBlock(block: number): void;
  setThorns(thorns: number): void;
  setWeak(weak: number): void;
}

/** 起きたことを順に見せる。タップで残りを早送りする */
export class EventPlayer {
  private fast = false;
  private readonly scene: Phaser.Scene;
  private readonly stage: Stage;

  constructor(scene: Phaser.Scene, stage: Stage) {
    this.scene = scene;
    this.stage = stage;
  }

  skip(): void {
    this.fast = true;
  }

  async play(events: readonly GameEvent[]): Promise<void> {
    for (const e of events) {
      if (!this.scene.scene.isActive()) return;
      await this.one(e);
    }
  }

  private wait(ms: number): Promise<void> {
    return new Promise((done) => {
      let left = ms;
      const step = (_time: number, delta: number) => {
        left -= this.fast ? delta * 8 : delta;
        if (left <= 0) end();
      };
      const end = () => {
        this.scene.events.off(Phaser.Scenes.Events.UPDATE, step);
        this.scene.events.off(Phaser.Scenes.Events.SHUTDOWN, end);
        done();
      };
      this.scene.events.on(Phaser.Scenes.Events.UPDATE, step);
      this.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, end);
    });
  }

  private pop(x: number, y: number, text: string, color: number, size: number = SIZE.top): void {
    const o = label(this.scene, x, y, text, { display: true, size, color, ox: 0.5 }).setDepth(10).setStroke(css(C.deep), 14);
    this.scene.tweens.add({ targets: o, y: y - 90, alpha: { from: 1, to: 0 }, duration: 700, ease: 'Quad.easeIn', onComplete: () => o.destroy() });
  }

  private shake(target: object, by = 18): void {
    this.scene.tweens.add({ targets: target, x: `+=${by}`, duration: 50, yoyo: true, repeat: 2 });
  }

  private async one(e: GameEvent): Promise<void> {
    const { stage, scene } = this;
    switch (e.type) {
      case 'useGear': {
        const card = stage.card(e.gearId);
        if (card) scene.tweens.add({ targets: card, y: '-=50', duration: 90, yoyo: true });
        if (e.weak) stage.setWeak(0);
        return this.wait(130);
      }
      case 'hit': {
        const v = stage.enemy(e.enemyId);
        v.setHp(e.hp);
        v.setGuard(e.guard);
        this.shake(v.body);
        this.pop(v.tile.x, v.tile.y - 40, e.dmg ? `${e.dmg}` : t('blocked'), e.dmg ? C.ink : C.block);
        if (!e.hp) scene.tweens.add({ targets: v.tile, alpha: 0.3, duration: 200 });
        return this.wait(230);
      }
      case 'block':
        stage.setBlock(e.block);
        this.pop(stage.gain.x, stage.gain.y, t('blockN', { n: e.amount }), C.block, SIZE.lead);
        return this.wait(200);
      case 'heal':
        if (!e.amount) return;
        stage.setHp(e.hp);
        this.pop(stage.hero.x - 160, stage.hero.y - 30, t('healed', { n: e.amount }), C.ok);
        return this.wait(200);
      case 'gearBroke': {
        const card = stage.card(e.gearId);
        if (card) {
          this.pop(card.x, card.y - 60, t('broken'), C.hot, SIZE.lead);
          this.shake(card);
          scene.tweens.add({ targets: card, alpha: 0.45, duration: 200 });
        }
        return this.wait(350);
      }
      case 'usedUp': {
        const card = stage.card(e.jarId);
        if (card) this.pop(card.x, card.y - 60, t('usedUp'), C.hot, SIZE.body);
        return this.wait(300);
      }
      case 'enemyAttack': {
        const v = stage.enemy(e.enemyId);
        scene.tweens.add({ targets: v.tile, y: '+=60', duration: 90, yoyo: true });
        await this.wait(110);
        stage.setHp(e.hp);
        stage.setBlock(e.block);
        if (e.dmg) {
          this.pop(stage.hero.x, stage.hero.y - 30, `-${e.dmg}`, C.hot);
          scene.cameras.main.shake(120, Math.min(0.012, 0.002 + e.dmg * 0.0007));
        } else this.pop(stage.hero.x, stage.hero.y - 30, t('blocked'), C.block, SIZE.lead);
        return this.wait(260);
      }
      case 'weaken': {
        const v = stage.enemy(e.enemyId);
        v.setWeak(e.amount);
        this.pop(v.tile.x, v.tile.y - 40, t('weakened', { n: e.amount }), C.block, SIZE.lead);
        return this.wait(300);
      }
      case 'enemyGuard': {
        const v = stage.enemy(e.enemyId);
        v.setGuard(e.amount);
        v.setWeak(0);
        this.pop(v.tile.x, v.tile.y - 40, t('guard', { v: e.amount }), C.block, SIZE.lead);
        return this.wait(250);
      }
      case 'enemyCharge': {
        const v = stage.enemy(e.enemyId);
        this.pop(v.tile.x, v.tile.y - 40, t('charge'), C.hot, SIZE.lead);
        return this.wait(250);
      }
      case 'thornsUp':
        stage.setThorns(e.thorns);
        this.pop(stage.gain.x, stage.gain.y, t('thornsUp', { n: e.amount }), C.ok, SIZE.lead);
        return this.wait(200);
      case 'thorns': {
        const v = stage.enemy(e.enemyId);
        v.setHp(e.hp);
        this.shake(v.body);
        this.pop(v.tile.x + 120, v.tile.y + 20, `${e.dmg}`, C.ok, SIZE.head);
        if (!e.hp) scene.tweens.add({ targets: v.tile, alpha: 0.3, duration: 200 });
        return this.wait(220);
      }
      case 'threaten': {
        const v = stage.enemy(e.enemyId);
        stage.setWeak(e.weak);
        this.pop(v.tile.x, v.tile.y - 40, t('threatenOf', { v: e.amount }), C.hot, SIZE.lead);
        return this.wait(320);
      }
      case 'bite': {
        const card = stage.card(e.gearId);
        if (card) {
          this.pop(card.x, card.y - 120, t('bitten'), C.hot, SIZE.lead);
          this.shake(card);
        }
        return this.wait(320);
      }
      case 'enrage': {
        const v = stage.enemy(e.enemyId);
        this.shake(v.tile, 30);
        this.pop(v.tile.x, v.tile.y - 100, t('enrage'), C.hot, SIZE.head);
        return this.wait(550);
      }
      case 'revive':
        stage.setHp(e.hp);
        this.pop(stage.hero.x + 200, stage.hero.y - 40, t('revive'), C.ok, SIZE.lead);
        return this.wait(500);
      case 'win':
        stage.setHp(e.hp);
        this.pop(W / 2, H / 2 - 120, t('won'), C.ok, SIZE.logo);
        return this.wait(650);
      case 'lose':
        this.pop(W / 2, H / 2 - 120, t('lost'), C.hot, SIZE.logo);
        return this.wait(900);
      case 'battleStart':
      case 'repaired':
      case 'reforged':
      case 'crafted':
      case 'discarded':
      case 'moved':
      case 'mixed':
      case 'drunk':
      case 'stuffed':
      case 'jarTaken':
      case 'eventStart':
      case 'eventDone':
        return;
    }
  }
}
