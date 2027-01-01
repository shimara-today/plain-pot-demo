import type Phaser from 'phaser';
import type { GameEvent } from '../../core/types.ts';
import { t } from '../../i18n/index.ts';
import type { GearId } from '../../core/data/gear.ts';
import { audio } from '../audio.ts';
import { C, H, W, SIZE } from '../theme.ts';
import { ENEMY_BODY_Y, type EnemyView } from '../ui/EnemyView.ts';
import type { Tile } from '../ui/Tile.ts';
import { CARD_H, CARD_W } from '../ui/widgets.ts';
import { Fx } from './Fx.ts';
import { isEcho, soundOf } from './sounds.ts';

/** これ以上のダメージは、数字を大きく出す */
const BIG = 15;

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
export class EventPlayer extends Fx {
  private readonly stage: Stage;
  /** 直前に使った装備。攻撃の音は、最初に当たった時だけ鳴らす */
  private used: GearId = 'fist';
  private hits: GameEvent[] = [];

  constructor(scene: Phaser.Scene, stage: Stage) {
    super(scene);
    this.stage = stage;
  }

  async play(events: readonly GameEvent[]): Promise<void> {
    for (const e of events) await this.one(e);
  }

  /** 倒れた敵が縮んで、かけらになる */
  private down(v: EnemyView): void {
    this.sound('sfx_down');
    this.move(v.body, { scale: 0, alpha: 0 }, 200, 'Back.easeIn');
    this.move(v.tile, { alpha: 0.3 }, 260);
    this.burst(v.tile.x, v.tile.y + ENEMY_BODY_Y, [C.ink, C.dim, C.hot], 8, { w: 120, h: 120, fall: 180, ms: 420 });
  }

  private async one(e: GameEvent): Promise<void> {
    const { stage } = this;
    const again = e.type === 'hit' && this.hits.length > 0;
    // 動きの後に鳴らす物は、それぞれの所で鳴らす
    if (e.type !== 'enemyAttack' && e.type !== 'gearBroke' && !isEcho(e, this.hits)) this.sound(soundOf(e, this.used));
    switch (e.type) {
      case 'useGear': {
        const card = stage.card(e.gearId);
        this.used = e.k;
        this.hits = [];
        if (card) this.move(card.setDepth(5), { y: '-=90', yoyo: true, hold: 60 }, 120, 'Quad.easeIn');
        if (e.weak) stage.setWeak(0);
        return this.wait(120);
      }
      case 'hit': {
        const v = stage.enemy(e.enemyId);
        this.hits.push(e);
        // 当たった瞬間に、少しだけ止める
        if (e.dmg) this.shine(v.body, v.tile.x, v.tile.y + ENEMY_BODY_Y, 170);
        await this.wait(again ? 20 : 60);
        v.setHp(e.hp);
        v.setGuard(e.guard);
        this.wobble(v.body, Math.min(34, 12 + e.dmg));
        this.pop(v.tile.x, v.tile.y - 40, e.dmg ? `${e.dmg}` : t('blocked'), e.dmg ? C.ink : C.block, e.dmg >= BIG ? SIZE.logo : SIZE.top);
        if (!e.hp) this.down(v);
        return this.wait(again ? 150 : 260);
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
        if (!card) {
          this.sound(soundOf(e));
          return this.wait(300);
        }
        // 一瞬止めて光らせてから、割る。一番強い演出
        this.flash(card.x, card.y, CARD_W, CARD_H, 260);
        this.move(card.setDepth(5), { scale: 1.08 }, 80);
        await this.wait(100);
        this.sound(soundOf(e));
        this.quake(0.9, 220);
        this.burst(card.x, card.y, [C.gold, C.ink, C.panel2, C.danger], 16, { w: CARD_W, h: CARD_H * 0.6, bit: 44, far: 260, fall: 300, ms: 620 });
        this.move(card, { scale: 0.94, alpha: 0.35, angle: 4 }, 90);
        this.pop(card.x, card.y - 120, t('broken'), C.hot, SIZE.head);
        return this.wait(500);
      }
      case 'usedUp': {
        const card = stage.card(e.jarId);
        if (card) this.pop(card.x, card.y - 60, t('usedUp'), C.hot, SIZE.body);
        return this.wait(300);
      }
      case 'enemyAttack': {
        const v = stage.enemy(e.enemyId);
        this.move(v.tile.setDepth(5), { y: '+=70', yoyo: true, hold: 40 }, 110, 'Quad.easeIn');
        await this.wait(110);
        this.sound(soundOf(e));
        stage.setHp(e.hp);
        stage.setBlock(e.block);
        if (e.dmg) {
          this.pop(stage.hero.x, stage.hero.y - 30, `-${e.dmg}`, C.hot);
          this.quake(0.17 + e.dmg * 0.06);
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
        this.wobble(v.body);
        this.pop(v.tile.x + 120, v.tile.y + 20, `${e.dmg}`, C.ok, SIZE.head);
        if (!e.hp) this.down(v);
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
          this.wobble(card);
        }
        return this.wait(320);
      }
      case 'enrage': {
        const v = stage.enemy(e.enemyId);
        this.wobble(v.tile, 30);
        this.quake(0.5, 300);
        this.pop(v.tile.x, v.tile.y - 100, t('enrage'), C.hot, SIZE.head);
        return this.wait(550);
      }
      case 'revive':
        stage.setHp(e.hp);
        this.pop(stage.hero.x + 200, stage.hero.y - 40, t('revive'), C.ok, SIZE.lead);
        return this.wait(500);
      case 'win':
        // 最後の戦の曲を止めて、勝った音を聞かせる
        if (e.boss) audio.music(null);
        stage.setHp(e.hp);
        this.pop(W / 2, H / 2 - 120, t('won'), C.ok, SIZE.logo);
        return this.wait(650);
      case 'lose':
        audio.music(null);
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
